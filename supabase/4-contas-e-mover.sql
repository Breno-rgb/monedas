-- =====================================================================
-- MONEDAS — atualização 4: CONTAS A PAGAR (✓) e MOVER LANÇAMENTOS DE MÊS
-- Como usar: Supabase → SQL Editor → New query → cole TUDO → Run. Uma vez só.
-- =====================================================================

-- Vencimento: o dia do mês em que a conta vence (vazio = gasto comum, já pago)
-- pago_em: lista dos meses ("AAAA-MM") em que a conta foi marcada como paga.
--          Num fixo (aluguel), cada mês tem o seu ✓.
alter table public.gastos
  add column vence_dia smallint check (vence_dia between 1 and 31),
  add column pago_em   text[] not null default '{}';


-- Soma N meses num "AAAA-MM" (ex: '2026-12' + 1 = '2027-01')
create function public.somar_meses(mes text, n int) returns text
language sql immutable set search_path = '' as $$
  select to_char(to_date(mes || '-01', 'YYYY-MM-DD') + make_interval(months => n), 'YYYY-MM')
$$;

-- Move gastos e entradas N meses (1 = pra frente, -1 = pra trás).
-- Anda junto: a data, o mês em que um fixo para e os ✓ de pago.
-- "security invoker": roda com as permissões de quem chamou, então as regras (RLS)
-- continuam valendo: ninguém move o que não é da própria carteira.
create function public.mover_meses(p_gastos uuid[], p_entradas uuid[], p_meses int) returns void
language sql security invoker set search_path = '' as $$
  update public.gastos set
    data     = (data + make_interval(months => p_meses))::date,
    para_em  = public.somar_meses(para_em, p_meses),
    pago_em  = coalesce((select array_agg(public.somar_meses(m, p_meses)) from unnest(pago_em) m), '{}')
  where id = any(p_gastos);
  update public.entradas set
    data     = (data + make_interval(months => p_meses))::date,
    para_em  = public.somar_meses(para_em, p_meses)
  where id = any(p_entradas);
$$;

revoke execute on function public.somar_meses(text, int), public.mover_meses(uuid[], uuid[], int) from public, anon;
grant execute on function public.somar_meses(text, int), public.mover_meses(uuid[], uuid[], int) to authenticated;
