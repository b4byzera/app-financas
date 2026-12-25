-- Dinheiro pedido emprestado ou emprestado a alguém, devolvido em uma data só.
-- conta_id vazio: o dinheiro já estava no saldo inicial, então o empréstimo não mexe nele.
create table public.emprestimos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sentido text not null check (sentido in ('pedi', 'emprestei')),
  pessoa text not null check (length(trim(pessoa)) > 0),
  valor numeric(14,2) not null check (valor > 0),
  data date not null,
  vence_em date not null check (vence_em >= data),
  conta_id uuid,
  pago_em date,
  conta_pagamento_id uuid,
  observacao text,
  criado_em timestamptz not null default now(),
  check ((pago_em is null) = (conta_pagamento_id is null)),
  foreign key (conta_id, usuario_id) references public.contas (id, usuario_id)
    deferrable initially deferred,
  foreign key (conta_pagamento_id, usuario_id) references public.contas (id, usuario_id)
    deferrable initially deferred
);

create index on public.emprestimos (usuario_id, vence_em);
create index on public.emprestimos (conta_id);
create index on public.emprestimos (conta_pagamento_id);

alter table public.emprestimos enable row level security;
revoke all on public.emprestimos from anon, authenticated;
grant select, insert, update, delete on public.emprestimos to authenticated;
create policy "dono acessa" on public.emprestimos for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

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
  - coalesce((select sum(case when e.sentido = 'pedi' then e.valor else -e.valor end)
              from public.emprestimos e where e.conta_pagamento_id = c.id), 0)
  as saldo
from public.contas c;
