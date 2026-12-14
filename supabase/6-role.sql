-- =====================================================================
-- MONEDAS — atualização 6: ROLÊ COM AMIGOS (racha de gastos)
-- Como usar: Supabase → SQL Editor → New query → cole TUDO → Run. Uma vez só.
--
-- O rolê fica dentro da carteira de quem organizou (o casal vê os dois).
-- Os amigos NÃO precisam de conta: são só nomes (role_pessoas).
-- =====================================================================

create table public.roles (
  id          uuid primary key default gen_random_uuid(),
  carteira_id uuid not null references public.carteiras(id) on delete cascade,
  nome        text not null check (char_length(nome) between 1 and 60),
  encerrado   boolean not null default false,
  criado_em   timestamptz not null default now()
);
create index roles_carteira on public.roles (carteira_id);

-- Quem está no rolê (só o nome)
create table public.role_pessoas (
  id      uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.roles(id) on delete cascade,
  nome    text not null check (char_length(nome) between 1 and 40),
  ordem   int not null default 0,
  unique (id, role_id)
);

-- O que foi comprado: quem pagou e entre quem divide (participantes vazio = todos)
create table public.role_gastos (
  id            uuid primary key default gen_random_uuid(),
  role_id       uuid not null references public.roles(id) on delete cascade,
  descricao     text not null check (char_length(descricao) between 1 and 80),
  valor         numeric(12,2) not null check (valor > 0),
  pagou_id      uuid not null,
  participantes uuid[] not null default '{}',
  data          date not null default current_date,
  criado_em     timestamptz not null default now(),
  -- quem pagou tem que ser uma pessoa DESTE rolê
  foreign key (pagou_id, role_id) references public.role_pessoas(id, role_id) on delete cascade
);
create index role_gastos_role on public.role_gastos (role_id);

-- "Esse rolê é de uma carteira minha?"
create function public.sou_do_role(r uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.roles x where x.id = r and public.sou_membro(x.carteira_id))
$$;

alter table public.roles        enable row level security;
alter table public.role_pessoas enable row level security;
alter table public.role_gastos  enable row level security;

create policy "rolês da minha carteira" on public.roles
  for all to authenticated using (public.sou_membro(carteira_id)) with check (public.sou_membro(carteira_id));
create policy "pessoas dos meus rolês" on public.role_pessoas
  for all to authenticated using (public.sou_do_role(role_id)) with check (public.sou_do_role(role_id));
create policy "gastos dos meus rolês" on public.role_gastos
  for all to authenticated using (public.sou_do_role(role_id)) with check (public.sou_do_role(role_id));

revoke all on public.roles, public.role_pessoas, public.role_gastos from anon;
grant select, insert, update, delete on public.roles, public.role_pessoas, public.role_gastos to authenticated;
revoke execute on function public.sou_do_role(uuid) from public, anon;
grant execute on function public.sou_do_role(uuid) to authenticated;

-- Tempo real: o casal vê o rolê atualizar junto
alter publication supabase_realtime add table public.roles, public.role_pessoas, public.role_gastos;
