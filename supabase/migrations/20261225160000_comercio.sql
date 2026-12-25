-- Nome do comércio onde a despesa foi feita ou de quem veio a receita. Opcional, pode ficar vazio.
alter table public.lancamentos add column comercio text;
