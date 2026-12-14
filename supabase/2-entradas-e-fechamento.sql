-- =====================================================================
-- MONEDAS — atualização 2: ENTRADAS (quanto dinheiro entrou)
-- Como usar: Supabase → SQL Editor → New query → cole TUDO → Run. Uma vez só.
-- (O schema.sql você já rodou antes; este aqui só ACRESCENTA.)
-- =====================================================================

create table public.entradas (
  id          uuid primary key default gen_random_uuid(),
  carteira_id uuid not null references public.carteiras(id) on delete cascade,
  descricao   text not null check (char_length(descricao) between 1 and 80),
  valor       numeric(12,2) not null check (valor > 0),
  data        date not null,
  -- "Todo mês" (ex: salário): vale do mês da data em diante...
  fixa        boolean not null default false,
  -- ...até parar. para_em = 1º mês em que ela NÃO entra mais ("AAAA-MM")
  para_em     text check (para_em ~ '^\d{4}-\d{2}$'),
  criado_por  uuid references auth.users(id) on delete set null,
  criado_em   timestamptz not null default now()
);
create index entradas_carteira_data on public.entradas (carteira_id, data);

-- Mesmas regras dos gastos: só quem é membro da carteira vê e mexe
alter table public.entradas enable row level security;

create policy "ver entradas da minha carteira" on public.entradas
  for select to authenticated using (public.sou_membro(carteira_id));
create policy "anotar entrada na minha carteira" on public.entradas
  for insert to authenticated with check (public.sou_membro(carteira_id) and criado_por = auth.uid());
create policy "mudar entrada da minha carteira" on public.entradas
  for update to authenticated using (public.sou_membro(carteira_id)) with check (public.sou_membro(carteira_id));
create policy "apagar entrada da minha carteira" on public.entradas
  for delete to authenticated using (public.sou_membro(carteira_id));

revoke all on public.entradas from anon;
grant select, insert, update, delete on public.entradas to authenticated;

-- Tempo real: quando um anota uma entrada, aparece pro outro
alter publication supabase_realtime add table public.entradas;

-- =====================================================================
-- FECHAMENTO DO MÊS: a resposta do pop-up "sobrou/faltou dinheiro no mês passado"
-- guardado = quanto NÃO passa pro mês seguinte.
--   Sobrou 300 e guardou 300  → guardado =  300 (o mês seguinte começa com 0)
--   Sobrou 300, "sobrou mesmo" → guardado =    0 (passa os 300)
--   Faltou 200 e cobriu        → guardado = -200 (o mês seguinte não começa negativo)
-- =====================================================================
create table public.fechamentos (
  carteira_id  uuid not null references public.carteiras(id) on delete cascade,
  mes          text not null check (mes ~ '^\d{4}-\d{2}$'),
  guardado     numeric(12,2) not null default 0,
  decidido_por uuid references auth.users(id) on delete set null,
  decidido_em  timestamptz not null default now(),
  primary key (carteira_id, mes)
);

alter table public.fechamentos enable row level security;
create policy "ver fechamentos da minha carteira" on public.fechamentos
  for select to authenticated using (public.sou_membro(carteira_id));
create policy "fechar mes da minha carteira" on public.fechamentos
  for insert to authenticated with check (public.sou_membro(carteira_id));
create policy "mudar fechamento da minha carteira" on public.fechamentos
  for update to authenticated using (public.sou_membro(carteira_id)) with check (public.sou_membro(carteira_id));

revoke all on public.fechamentos from anon;
grant select, insert, update on public.fechamentos to authenticated;
alter publication supabase_realtime add table public.fechamentos;
