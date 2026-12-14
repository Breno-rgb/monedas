-- =====================================================================
-- MONEDAS — atualização 5: VENCIMENTO POR CATEGORIA (ex: "Cartão de crédito vence dia 10")
-- Como usar: Supabase → SQL Editor → New query → cole TUDO → Run. Uma vez só.
-- =====================================================================

-- Categoria pode ter um dia de vencimento. Todo gasto dela vira conta a pagar nesse dia.
-- mes_seguinte: não é mais usado pelo app (desde a 3.1 o mês da conta é a data do gasto).
alter table public.categorias
  add column if not exists vence_dia    smallint check (vence_dia between 1 and 31),
  add column if not exists mes_seguinte boolean not null default false;

-- No gasto, vence_dia agora pode ser 0 = "sem vencimento" mesmo se a categoria tiver um.
-- (vazio = segue a categoria; 1 a 31 = vencimento só dele)
alter table public.gastos drop constraint if exists gastos_vence_dia_check;
alter table public.gastos add constraint gastos_vence_dia_check check (vence_dia between 0 and 31);

-- Avisa o Supabase pra reler as tabelas (evita o erro "schema cache")
notify pgrst, 'reload schema';
