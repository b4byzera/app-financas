-- Cartões, contas que se repetem e compras parceladas: tudo que precisa ser gravado de uma vez só.
-- O mês da fatura é o mês em que ela vence. Compra no dia do fechamento já entra na fatura seguinte.

-- Último mês já criado. Assim, uma ocorrência apagada ou com a data mudada não volta sozinha.
alter table public.recorrencias add column gerado_ate date check (extract(day from gerado_ate) = 1);

-- Dia 31 vira o último dia dos meses menores.
create function public.dia_no_mes(p_mes date, p_dia int) returns date
language sql immutable set search_path = ''
as $$ select least(p_mes + p_dia - 1, (p_mes + interval '1 month')::date - 1) $$;

create function public.fechamento_da_fatura(p_mes date, p_fecha int, p_vence int) returns date
language sql immutable set search_path = ''
as $$ select public.dia_no_mes(case when p_fecha < p_vence then p_mes else (p_mes - interval '1 month')::date end, p_fecha) $$;

create function public.mes_da_fatura(p_cartao uuid, p_data date) returns date
language plpgsql stable security invoker set search_path = ''
as $$
declare
  c public.cartoes;
  v_mes date := date_trunc('month', p_data)::date;
begin
  select * into c from public.cartoes where id = p_cartao;
  if not found then raise exception 'Cartão não encontrado.'; end if;
  while public.fechamento_da_fatura(v_mes, c.dia_fechamento, c.dia_vencimento) <= p_data loop
    v_mes := (v_mes + interval '1 month')::date;
  end loop;
  return v_mes;
end $$;

-- Devolve a fatura do mês e cria se ainda não existe.
create function public.garantir_fatura(p_cartao uuid, p_mes date) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare v_id uuid;
begin
  insert into public.faturas (cartao_id, mes, fecha_em, vence_em)
  select id, p_mes, public.fechamento_da_fatura(p_mes, dia_fechamento, dia_vencimento), public.dia_no_mes(p_mes, dia_vencimento)
  from public.cartoes where id = p_cartao
  on conflict (cartao_id, mes) do nothing;
  select id into v_id from public.faturas where cartao_id = p_cartao and mes = p_mes;
  if v_id is null then raise exception 'Cartão não encontrado.'; end if;
  return v_id;
end $$;

-- Ao trocar os dias do cartão, as faturas que ainda não fecharam acompanham.
create function public.acertar_faturas() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  update public.faturas set
    fecha_em = public.fechamento_da_fatura(mes, new.dia_fechamento, new.dia_vencimento),
    vence_em = public.dia_no_mes(mes, new.dia_vencimento)
  where cartao_id = new.id and fecha_em >= current_date;
  return null;
end $$;
create trigger acertar_faturas after update of dia_fechamento, dia_vencimento on public.cartoes
for each row when ((old.dia_fechamento, old.dia_vencimento) is distinct from (new.dia_fechamento, new.dia_vencimento))
execute function public.acertar_faturas();

-- Cria (p_item nulo) ou edita uma compra no cartão, em uma ou mais parcelas.
-- p_item é um lançamento: da compra à vista, de qualquer parcela, ou um que saía de uma conta.
create function public.salvar_compra(p_item uuid, p_dados jsonb) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  antigo public.lancamentos;
  v_cartao uuid := (p_dados->>'cartao_id')::uuid;
  v_data date := (p_dados->>'data')::date;
  v_parcelas int := coalesce((p_dados->>'parcelas')::int, 1);
  v_centavos bigint := round((p_dados->>'valor')::numeric * 100);
  v_mes date;
  v_compra uuid;
begin
  if v_parcelas not between 1 and 99 then raise exception 'Escolha de 1 a 99 parcelas.'; end if;
  if v_centavos < v_parcelas then raise exception 'O valor é pequeno demais para tantas parcelas.'; end if;
  if p_item is not null then
    select * into antigo from public.lancamentos where id = p_item for update;
    if not found then raise exception 'Compra não encontrada. Feche e abra de novo.'; end if;
  end if;
  v_mes := public.mes_da_fatura(v_cartao, v_data);

  if p_item is not null and v_parcelas = 1 and antigo.compra_parcelada_id is null then
    update public.lancamentos set
      tipo = 'despesa', descricao = p_dados->>'descricao', valor = v_centavos / 100.0, data = v_data, pago = true,
      categoria_id = (p_dados->>'categoria_id')::uuid, conta_id = null, fatura_id = public.garantir_fatura(v_cartao, v_mes),
      comercio = p_dados->>'comercio', observacao = p_dados->>'observacao'
    where id = p_item;
    return;
  end if;

  if antigo.compra_parcelada_id is not null then
    delete from public.compras_parceladas where id = antigo.compra_parcelada_id;
  elsif p_item is not null then
    delete from public.lancamentos where id = p_item;
  end if;
  if v_parcelas > 1 then
    insert into public.compras_parceladas (descricao, valor_total, parcelas, comprado_em)
    values (p_dados->>'descricao', v_centavos / 100.0, v_parcelas, v_data) returning id into v_compra;
  end if;
  -- Os centavos que sobram ficam nas primeiras parcelas
  for i in 0 .. v_parcelas - 1 loop
    insert into public.lancamentos (tipo, descricao, valor, data, pago, categoria_id, fatura_id, compra_parcelada_id, parcela, comercio, observacao)
    values ('despesa', p_dados->>'descricao',
      (v_centavos / v_parcelas + case when i < v_centavos % v_parcelas then 1 else 0 end) / 100.0,
      (v_data + make_interval(months => i))::date, true, (p_dados->>'categoria_id')::uuid,
      public.garantir_fatura(v_cartao, (v_mes + make_interval(months => i))::date),
      v_compra, case when v_compra is not null then i + 1 end, p_dados->>'comercio', p_dados->>'observacao');
  end loop;
end $$;

-- Cria os lançamentos que faltam das contas que se repetem, um por mês, até o mês de p_ate.
create function public.gerar_recorrencias(p_ate date) returns int
language plpgsql security invoker set search_path = ''
as $$
declare
  r public.recorrencias;
  v_limite date := date_trunc('month', p_ate)::date;
  v_mes date;
  v_data date;
  v_ultimo date;
  v_criados int := 0;
begin
  if p_ate > current_date + 100 then raise exception 'Data longe demais.'; end if;
  for r in select * from public.recorrencias where gerado_ate is null or gerado_ate < v_limite order by id for update loop
    v_ultimo := r.gerado_ate;
    v_mes := coalesce((r.gerado_ate + interval '1 month')::date, date_trunc('month', r.inicio)::date);
    while v_mes <= v_limite loop
      v_data := public.dia_no_mes(v_mes, r.dia);
      exit when v_data > r.fim;
      insert into public.lancamentos (tipo, descricao, valor, data, pago, categoria_id, conta_id, fatura_id, recorrencia_id)
      values (r.tipo, r.descricao, r.valor, v_data, r.cartao_id is not null, r.categoria_id, r.conta_id,
        case when r.cartao_id is not null then public.garantir_fatura(r.cartao_id, public.mes_da_fatura(r.cartao_id, v_data)) end, r.id)
      on conflict (recorrencia_id, data) do nothing;
      if found then v_criados := v_criados + 1; end if;
      v_ultimo := v_mes;
      v_mes := (v_mes + interval '1 month')::date;
    end loop;
    if v_ultimo is distinct from r.gerado_ate then
      update public.recorrencias set gerado_ate = v_ultimo where id = r.id;
    end if;
  end loop;
  return v_criados;
end $$;

-- Cria (p_id nulo) ou edita uma conta que se repete. A edição vale para o que ainda vai vencer; o resto fica como está.
create function public.salvar_recorrencia(p_id uuid, p_dados jsonb, p_hoje date, p_ate date) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  r public.recorrencias;
  l public.lancamentos;
  v_dia_antigo int;
  v_data date;
  v_cortado date;
begin
  if p_id is null then
    insert into public.recorrencias (tipo, descricao, valor, categoria_id, conta_id, cartao_id, dia, inicio, fim)
    values (p_dados->>'tipo', p_dados->>'descricao', (p_dados->>'valor')::numeric, (p_dados->>'categoria_id')::uuid,
      (p_dados->>'conta_id')::uuid, (p_dados->>'cartao_id')::uuid, (p_dados->>'dia')::int, (p_dados->>'inicio')::date, (p_dados->>'fim')::date);
  else
    select dia into v_dia_antigo from public.recorrencias where id = p_id for update;
    if not found then raise exception 'Esta conta não existe mais. Feche e abra a tela de novo.'; end if;
    update public.recorrencias set
      descricao = p_dados->>'descricao', valor = (p_dados->>'valor')::numeric, categoria_id = (p_dados->>'categoria_id')::uuid,
      conta_id = (p_dados->>'conta_id')::uuid, cartao_id = (p_dados->>'cartao_id')::uuid,
      dia = (p_dados->>'dia')::int, fim = (p_dados->>'fim')::date
    where id = p_id returning * into r;

    for l in select * from public.lancamentos
             where recorrencia_id = p_id and data >= p_hoje and (not pago or fatura_id is not null) order by data for update loop
      v_data := l.data;
      if r.dia <> v_dia_antigo then
        v_data := public.dia_no_mes(date_trunc('month', l.data)::date, r.dia);
        if exists (select 1 from public.lancamentos where recorrencia_id = p_id and data = v_data and id <> l.id) then v_data := l.data; end if;
      end if;
      if v_data > r.fim then
        delete from public.lancamentos where id = l.id;
        v_cortado := least(v_cortado, date_trunc('month', l.data)::date);
        continue;
      end if;
      update public.lancamentos set
        descricao = r.descricao, valor = r.valor, categoria_id = r.categoria_id, data = v_data,
        conta_id = r.conta_id, pago = r.cartao_id is not null,
        fatura_id = case when r.cartao_id is not null then public.garantir_fatura(r.cartao_id, public.mes_da_fatura(r.cartao_id, v_data)) end
      where id = l.id;
    end loop;
    -- Só quando a pessoa pede: o valor novo vale também para os meses que já passaram
    if (p_dados->>'todos')::boolean then
      update public.lancamentos set valor = r.valor where recorrencia_id = p_id;
    end if;
    -- O que foi cortado pelo fim pode voltar se o fim mudar depois
    if v_cortado is not null then
      update public.recorrencias set gerado_ate = (v_cortado - interval '1 month')::date where id = p_id;
    end if;
  end if;
  perform public.gerar_recorrencias(p_ate);
end $$;

-- Leva um valor novo do lançamento de um mês para os outros meses da mesma conta.
-- 'frente' e 'tras' incluem o próprio mês; só o que vai para a frente muda os meses que ainda serão criados.
create function public.mudar_valor_recorrente(p_item uuid, p_valor numeric, p_onde text) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  v_conta uuid;
  v_data date;
begin
  if p_onde not in ('frente', 'tras', 'todos') then raise exception 'Escolha em quais meses mudar.'; end if;
  select recorrencia_id, data into v_conta, v_data from public.lancamentos where id = p_item;
  if v_conta is null then raise exception 'Este lançamento não se repete mais. Feche e abra de novo.'; end if;
  perform 1 from public.recorrencias where id = v_conta for update;
  update public.lancamentos set valor = p_valor
  where recorrencia_id = v_conta
    and (p_onde = 'todos' or (p_onde = 'frente' and data >= v_data) or (p_onde = 'tras' and data <= v_data));
  if p_onde <> 'tras' then
    update public.recorrencias set valor = p_valor where id = v_conta;
  end if;
end $$;

-- Para de repetir: some o que ainda vai vencer e fica o que já passou ou foi pago.
create function public.apagar_recorrencia(p_id uuid, p_hoje date) returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  delete from public.lancamentos
  where recorrencia_id = p_id and data >= p_hoje and (not pago or fatura_id is not null);
  delete from public.recorrencias where id = p_id;
end $$;

do $$
declare f text;
begin
  foreach f in array array['dia_no_mes(date, int)', 'fechamento_da_fatura(date, int, int)', 'mes_da_fatura(uuid, date)',
    'garantir_fatura(uuid, date)', 'salvar_compra(uuid, jsonb)', 'gerar_recorrencias(date)',
    'salvar_recorrencia(uuid, jsonb, date, date)', 'apagar_recorrencia(uuid, date)', 'mudar_valor_recorrente(uuid, numeric, text)']
  loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke all on function public.acertar_faturas() from public, anon, authenticated;
