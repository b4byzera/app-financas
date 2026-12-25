-- App de finanças pessoais: esquema inicial do banco
-- Regras gerais:
--   * toda linha tem usuario_id, e cada pessoa só enxerga as próprias linhas (RLS)
--   * valores em reais, sempre positivos; o tipo diz se entra ou sai
--   * as chaves compostas (id, usuario_id) impedem apontar para dados de outra pessoa


create table public.contas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  tipo text not null check (tipo in ('corrente', 'poupanca', 'dinheiro', 'investimento')),
  saldo_inicial numeric(14,2) not null default 0,
  arquivada boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (id, usuario_id),
  unique (usuario_id, nome)
);

create table public.categorias (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  tipo text not null check (tipo in ('receita', 'despesa')),
  cor text,
  arquivada boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (id, usuario_id),
  unique (id, usuario_id, tipo),
  unique (usuario_id, tipo, nome)
);

create table public.cartoes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  limite numeric(14,2) check (limite >= 0),
  dia_fechamento smallint not null check (dia_fechamento between 1 and 31),
  dia_vencimento smallint not null check (dia_vencimento between 1 and 31),
  arquivado boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (id, usuario_id),
  unique (usuario_id, nome)
);

create table public.faturas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cartao_id uuid not null,
  mes date not null check (extract(day from mes) = 1),
  fecha_em date not null,
  vence_em date not null check (vence_em >= fecha_em),
  unique (id, usuario_id),
  unique (cartao_id, mes),
  foreign key (cartao_id, usuario_id) references public.cartoes (id, usuario_id)
    deferrable initially deferred
);

create table public.compras_parceladas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  descricao text not null,
  valor_total numeric(14,2) not null check (valor_total > 0),
  parcelas smallint not null check (parcelas between 2 and 99),
  comprado_em date not null,
  criado_em timestamptz not null default now(),
  unique (id, usuario_id)
);

create table public.recorrencias (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('receita', 'despesa')),
  descricao text not null,
  valor numeric(14,2) not null check (valor > 0),
  categoria_id uuid,
  conta_id uuid,
  cartao_id uuid,
  dia smallint not null check (dia between 1 and 31),
  inicio date not null,
  fim date check (fim >= inicio),
  criado_em timestamptz not null default now(),
  unique (id, usuario_id),
  check (num_nonnulls(conta_id, cartao_id) = 1),
  foreign key (categoria_id, usuario_id, tipo) references public.categorias (id, usuario_id, tipo)
    deferrable initially deferred,
  foreign key (conta_id, usuario_id) references public.contas (id, usuario_id)
    deferrable initially deferred,
  foreign key (cartao_id, usuario_id) references public.cartoes (id, usuario_id)
    deferrable initially deferred
);

create table public.lancamentos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('receita', 'despesa')),
  descricao text not null,
  valor numeric(14,2) not null check (valor > 0),
  data date not null,
  pago boolean not null default true,
  categoria_id uuid,
  conta_id uuid,
  fatura_id uuid,
  compra_parcelada_id uuid,
  parcela smallint check (parcela >= 1),
  recorrencia_id uuid,
  observacao text,
  criado_em timestamptz not null default now(),
  -- um lançamento sai de uma conta ou entra em uma fatura, nunca os dois
  check (num_nonnulls(conta_id, fatura_id) = 1),
  check ((compra_parcelada_id is null) = (parcela is null)),
  check (compra_parcelada_id is null or fatura_id is not null),
  unique (compra_parcelada_id, parcela),
  -- impede criar duas vezes o mesmo lançamento recorrente
  unique (recorrencia_id, data),
  foreign key (categoria_id, usuario_id, tipo) references public.categorias (id, usuario_id, tipo)
    deferrable initially deferred,
  foreign key (conta_id, usuario_id) references public.contas (id, usuario_id)
    deferrable initially deferred,
  foreign key (fatura_id, usuario_id) references public.faturas (id, usuario_id)
    deferrable initially deferred,
  foreign key (compra_parcelada_id, usuario_id) references public.compras_parceladas (id, usuario_id)
    on delete cascade,
  foreign key (recorrencia_id, usuario_id) references public.recorrencias (id, usuario_id)
    on delete set null (recorrencia_id)
);

create table public.transferencias (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  conta_origem_id uuid not null,
  conta_destino_id uuid not null,
  valor numeric(14,2) not null check (valor > 0),
  data date not null,
  criado_em timestamptz not null default now(),
  check (conta_origem_id <> conta_destino_id),
  foreign key (conta_origem_id, usuario_id) references public.contas (id, usuario_id)
    deferrable initially deferred,
  foreign key (conta_destino_id, usuario_id) references public.contas (id, usuario_id)
    deferrable initially deferred
);

create table public.pagamentos_fatura (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fatura_id uuid not null,
  conta_id uuid not null,
  valor numeric(14,2) not null check (valor > 0),
  data date not null,
  criado_em timestamptz not null default now(),
  foreign key (fatura_id, usuario_id) references public.faturas (id, usuario_id)
    deferrable initially deferred,
  foreign key (conta_id, usuario_id) references public.contas (id, usuario_id)
    deferrable initially deferred
);

create table public.orcamentos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  categoria_id uuid not null,
  tipo text not null default 'despesa' check (tipo = 'despesa'),
  mes date not null check (extract(day from mes) = 1),
  limite numeric(14,2) not null check (limite > 0),
  unique (categoria_id, mes),
  foreign key (categoria_id, usuario_id, tipo) references public.categorias (id, usuario_id, tipo)
    on delete cascade
);

-- Índices
create index on public.faturas (usuario_id, mes);
create index on public.compras_parceladas (usuario_id);
create index on public.recorrencias (usuario_id);
create index on public.recorrencias (categoria_id);
create index on public.recorrencias (conta_id);
create index on public.recorrencias (cartao_id);
create index on public.lancamentos (usuario_id, data desc);
create index on public.lancamentos (categoria_id, data);
create index on public.lancamentos (conta_id);
create index on public.lancamentos (fatura_id);
create index on public.transferencias (usuario_id, data desc);
create index on public.transferencias (conta_origem_id);
create index on public.transferencias (conta_destino_id);
create index on public.pagamentos_fatura (usuario_id);
create index on public.pagamentos_fatura (fatura_id);
create index on public.pagamentos_fatura (conta_id);
create index on public.orcamentos (usuario_id, mes);

-- Segurança: cada pessoa só acessa as próprias linhas; quem não entrou não acessa nada
do $$
declare t text;
begin
  foreach t in array array['contas','categorias','cartoes','faturas','compras_parceladas',
    'recorrencias','lancamentos','transferencias','pagamentos_fatura','orcamentos']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "dono acessa" on public.%I for all to authenticated
      using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Saldos calculados, nunca digitados
create view public.saldos_contas with (security_invoker = true) as
select c.id as conta_id, c.usuario_id, c.nome,
  c.saldo_inicial
  + coalesce((select sum(case when l.tipo = 'receita' then l.valor else -l.valor end)
              from public.lancamentos l where l.conta_id = c.id and l.pago), 0)
  + coalesce((select sum(t.valor) from public.transferencias t where t.conta_destino_id = c.id), 0)
  - coalesce((select sum(t.valor) from public.transferencias t where t.conta_origem_id = c.id), 0)
  - coalesce((select sum(p.valor) from public.pagamentos_fatura p where p.conta_id = c.id), 0)
  as saldo
from public.contas c;

create view public.totais_faturas with (security_invoker = true) as
select f.id as fatura_id, f.usuario_id, f.cartao_id, f.mes, f.fecha_em, f.vence_em, x.total, y.pago,
  x.total - y.pago as em_aberto
from public.faturas f
cross join lateral (
  select coalesce(sum(case when l.tipo = 'despesa' then l.valor else -l.valor end), 0) as total
  from public.lancamentos l where l.fatura_id = f.id) x
cross join lateral (
  select coalesce(sum(p.valor), 0) as pago
  from public.pagamentos_fatura p where p.fatura_id = f.id) y;

revoke all on public.saldos_contas, public.totais_faturas from anon, authenticated;
grant select on public.saldos_contas, public.totais_faturas to authenticated;

