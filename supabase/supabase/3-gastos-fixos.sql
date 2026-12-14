-- =====================================================================
-- MONEDAS — atualização 3: GASTOS FIXOS (aluguel, internet, academia...)
-- Como usar: Supabase → SQL Editor → New query → cole TUDO → Run. Uma vez só.
-- Funciona igual à entrada "todo mês": vale do mês da data em diante, até parar.
-- =====================================================================
alter table public.gastos
  add column fixo    boolean not null default false,
  add column para_em text check (para_em ~ '^\d{4}-\d{2}$'); -- 1º mês em que NÃO entra mais
