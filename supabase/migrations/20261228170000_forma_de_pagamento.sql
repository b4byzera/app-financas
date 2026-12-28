-- Como o dinheiro saiu ou entrou. O cartão já se reconhece pela fatura e o dinheiro, pelo tipo da conta.
-- Fica vazio nos lançamentos antigos e nos criados pelas contas que se repetem.
alter table public.lancamentos add column forma text check (forma in ('pix', 'boleto', 'debito', 'deposito'));

-- Um lançamento que passa para o cartão deixa de ser Pix, boleto ou débito.
create function public.limpar_forma() returns trigger
language plpgsql security invoker set search_path = ''
as $$ begin new.forma := null; return new; end $$;
create trigger limpar_forma before insert or update on public.lancamentos
for each row when (new.fatura_id is not null and new.forma is not null) execute function public.limpar_forma();
revoke all on function public.limpar_forma() from public, anon, authenticated;
