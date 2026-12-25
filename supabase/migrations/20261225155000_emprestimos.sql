-- Dinheiro pedido emprestado ou emprestado a alguém, devolvido em uma ou mais parcelas.
-- conta_id vazio: o dinheiro já estava no saldo inicial, então o empréstimo não mexe nele.
create table public.emprestimos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sentido text not null check (sentido in ('pedi', 'emprestei')),
  pessoa text not null check (length(trim(pessoa)) > 0),
  valor numeric(14,2) not null check (valor > 0),
  data date not null,
  conta_id uuid,
  observacao text,
  criado_em timestamptz not null default now(),
  unique (id, usuario_id),
  foreign key (conta_id, usuario_id) references public.contas (id, usuario_id)
    deferrable initially deferred
);

-- A soma das parcelas pode ser diferente do valor emprestado, por causa dos juros.
create table public.parcelas_emprestimo (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  emprestimo_id uuid not null,
  numero smallint not null check (numero between 1 and 99),
  valor numeric(14,2) not null check (valor > 0),
  vence_em date not null,
  pago_em date,
  conta_pagamento_id uuid,
  check ((pago_em is null) = (conta_pagamento_id is null)),
  -- conferido só no fim da transação, para poder renumerar
  unique (emprestimo_id, numero) deferrable initially deferred,
  foreign key (emprestimo_id, usuario_id) references public.emprestimos (id, usuario_id)
    on delete cascade,
  foreign key (conta_pagamento_id, usuario_id) references public.contas (id, usuario_id)
    deferrable initially deferred
);

create index on public.emprestimos (usuario_id);
create index on public.emprestimos (conta_id);
create index on public.parcelas_emprestimo (usuario_id, vence_em);
create index on public.parcelas_emprestimo (conta_pagamento_id);

do $$
declare t text;
begin
  foreach t in array array['emprestimos','parcelas_emprestimo']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "dono acessa" on public.%I for all to authenticated
      using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()))', t);
  end loop;
end $$;

-- O que pedi entra na conta e sai quando devolvo; o que emprestei sai e volta.
create or replace view public.saldos_contas with (security_invoker = true) as
select c.id as conta_id, c.usuario_id, c.nome,
  c.saldo_inicial
  + coalesce((select sum(case when l.tipo = 'receita' then l.valor else -l.valor end)
              from public.lancamentos l where l.conta_id = c.id and l.pago), 0)
  + coalesce((select sum(t.valor) from public.transferencias t where t.conta_destino_id = c.id), 0)
  - coalesce((select sum(t.valor) from public.transferencias t where t.conta_origem_id = c.id), 0)
  - coalesce((select sum(p.valor) from public.pagamentos_fatura p where p.conta_id = c.id), 0)
  + coalesce((select sum(case when e.sentido = 'pedi' then e.valor else -e.valor end)
              from public.emprestimos e where e.conta_id = c.id), 0)
  - coalesce((select sum(case when e.sentido = 'pedi' then p.valor else -p.valor end)
              from public.parcelas_emprestimo p join public.emprestimos e on e.id = p.emprestimo_id
              where p.conta_pagamento_id = c.id), 0)
  as saldo
from public.contas c;

-- Cria (p_id nulo) ou edita um empréstimo com todas as suas parcelas, tudo ou nada.
-- p_parcelas é a lista completa: [{id, valor, vence_em}], com id nulo nas novas.
create function public.salvar_emprestimo(p_id uuid, p_dados jsonb, p_parcelas jsonb) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_id uuid;
  v_ids uuid[];
  v_numero int := 0;
  p record;
begin
  if jsonb_typeof(p_parcelas) is distinct from 'array' or jsonb_array_length(p_parcelas) not between 1 and 99 then
    raise exception 'Um empréstimo precisa ter de 1 a 99 parcelas.';
  end if;

  if p_id is null then
    insert into public.emprestimos (sentido, pessoa, valor, data, conta_id, observacao)
    values (p_dados->>'sentido', p_dados->>'pessoa', (p_dados->>'valor')::numeric, (p_dados->>'data')::date,
      (p_dados->>'conta_id')::uuid, p_dados->>'observacao')
    returning id into v_id;
  else
    update public.emprestimos set
      sentido = p_dados->>'sentido', pessoa = p_dados->>'pessoa', valor = (p_dados->>'valor')::numeric,
      data = (p_dados->>'data')::date, conta_id = (p_dados->>'conta_id')::uuid, observacao = p_dados->>'observacao'
    where id = p_id returning id into v_id;
    if v_id is null then raise exception 'Empréstimo não encontrado.'; end if;
  end if;

  -- Trava as parcelas para ninguém pagar uma delas no meio da edição
  perform 1 from public.parcelas_emprestimo where emprestimo_id = v_id for update;

  select array_agg((x->>'id')::uuid) filter (where x->>'id' is not null)
    into v_ids from jsonb_array_elements(p_parcelas) x;
  v_ids := coalesce(v_ids, '{}');
  if exists (select 1 from public.parcelas_emprestimo
             where emprestimo_id = v_id and pago_em is not null and id <> all (v_ids)) then
    raise exception 'Uma parcela já paga não pode ser apagada. Volte a parcela para em aberto primeiro.';
  end if;
  delete from public.parcelas_emprestimo where emprestimo_id = v_id and id <> all (v_ids);

  for p in
    select (x->>'id')::uuid as id, (x->>'valor')::numeric(14,2) as valor, (x->>'vence_em')::date as vence_em
    from jsonb_array_elements(p_parcelas) with ordinality as l (x, ordem)
    order by (x->>'vence_em')::date, ordem
  loop
    v_numero := v_numero + 1;
    if p.id is null then
      insert into public.parcelas_emprestimo (emprestimo_id, numero, valor, vence_em)
      values (v_id, v_numero, p.valor, p.vence_em);
      continue;
    end if;
    if exists (select 1 from public.parcelas_emprestimo where id = p.id and emprestimo_id = v_id
               and pago_em is not null and (valor, vence_em) is distinct from (p.valor, p.vence_em)) then
      raise exception 'Uma parcela já paga não pode ser alterada. Volte a parcela para em aberto primeiro.';
    end if;
    update public.parcelas_emprestimo set numero = v_numero, valor = p.valor, vence_em = p.vence_em
    where id = p.id and emprestimo_id = v_id;
    if not found then raise exception 'Parcela não encontrada. Feche e abra o empréstimo de novo.'; end if;
  end loop;

  if (select count(*) from public.parcelas_emprestimo where emprestimo_id = v_id) <> v_numero then
    raise exception 'A mesma parcela apareceu duas vezes.';
  end if;
  return v_id;
end $$;

revoke all on function public.salvar_emprestimo(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.salvar_emprestimo(uuid, jsonb, jsonb) to authenticated;
