-- =====================================================================
-- MONEDAS 2.0 — banco de dados
-- Como usar: Supabase → SQL Editor → New query → cole TUDO → Run.
-- (Rode uma vez só, num projeto novo.)
--
-- A ideia: tudo mora dentro de uma CARTEIRA. Cada pessoa tem a sua.
-- Quando alguém aceita um convite, vira MEMBRO da carteira de quem convidou,
-- e os dois passam a ver e anotar os mesmos gastos, ao mesmo tempo.
--
-- Segurança: o site usa a chave "publishable" (pública). Quem impede uma
-- pessoa de ver a carteira da outra são as regras RLS lá embaixo.
-- =====================================================================

-- ---------- 1. TABELAS ----------

create table public.carteiras (
  id        uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now()
);

-- Quem está em cada carteira (1 pessoa, ou 2 se for casal)
create table public.membros (
  carteira_id uuid not null references public.carteiras(id) on delete cascade,
  usuario_id  uuid not null references auth.users(id) on delete cascade,
  nome        text not null default '',
  entrou_em   timestamptz not null default now(),
  primary key (carteira_id, usuario_id)
);

create table public.categorias (
  id          uuid primary key default gen_random_uuid(),
  carteira_id uuid not null references public.carteiras(id) on delete cascade,
  nome        text not null check (char_length(nome) between 1 and 40),
  limite      numeric(12,2) not null default 0 check (limite >= 0),
  cor         text not null check (cor ~ '^#[0-9A-Fa-f]{6}$'),
  fixa        boolean not null default false, -- "Outros": não pode ser apagada
  ordem       int not null default 0,
  unique (id, carteira_id)
);

create table public.gastos (
  id           uuid primary key default gen_random_uuid(),
  carteira_id  uuid not null references public.carteiras(id) on delete cascade,
  categoria_id uuid not null,
  descricao    text not null check (char_length(descricao) between 1 and 80),
  valor        numeric(12,2) not null check (valor > 0),
  data         date not null,
  criado_por   uuid references auth.users(id) on delete set null,
  -- Parcelados: todas as parcelas de uma compra têm o mesmo "grupo"
  grupo        uuid,
  parcela      int check (parcela >= 1),
  parcelas     int check (parcelas between 2 and 48),
  criado_em    timestamptz not null default now(),
  -- a categoria precisa ser da MESMA carteira do gasto
  foreign key (categoria_id, carteira_id) references public.categorias(id, carteira_id)
);
create index gastos_carteira_data on public.gastos (carteira_id, data);
create index gastos_grupo on public.gastos (grupo) where grupo is not null;

-- Convite: um código que vale 7 dias e serve pra 1 pessoa
create table public.convites (
  codigo      text primary key check (char_length(codigo) between 16 and 64),
  carteira_id uuid not null references public.carteiras(id) on delete cascade,
  criado_por  uuid not null references auth.users(id) on delete cascade,
  expira_em   timestamptz not null default now() + interval '7 days',
  usado_por   uuid references auth.users(id) on delete set null
);


-- ---------- 2. "SOU MEMBRO DESTA CARTEIRA?" ----------
-- Usada por todas as regras abaixo.

create function public.sou_membro(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.membros m where m.carteira_id = c and m.usuario_id = auth.uid()
  )
$$;


-- ---------- 3. REGRAS (RLS): cada um só mexe na própria carteira ----------

alter table public.carteiras  enable row level security;
alter table public.membros    enable row level security;
alter table public.categorias enable row level security;
alter table public.gastos     enable row level security;
alter table public.convites   enable row level security;

create policy "ver minha carteira" on public.carteiras
  for select to authenticated using (public.sou_membro(id));

create policy "ver membros da minha carteira" on public.membros
  for select to authenticated using (public.sou_membro(carteira_id));
create policy "mudar meu nome" on public.membros
  for update to authenticated using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());
create policy "sair da carteira" on public.membros
  for delete to authenticated using (usuario_id = auth.uid());

create policy "ver categorias da minha carteira" on public.categorias
  for select to authenticated using (public.sou_membro(carteira_id));
create policy "criar categoria na minha carteira" on public.categorias
  for insert to authenticated with check (public.sou_membro(carteira_id) and not fixa);
create policy "mudar categoria da minha carteira" on public.categorias
  for update to authenticated using (public.sou_membro(carteira_id)) with check (public.sou_membro(carteira_id));
create policy "apagar categoria (menos Outros)" on public.categorias
  for delete to authenticated using (public.sou_membro(carteira_id) and not fixa);

create policy "ver gastos da minha carteira" on public.gastos
  for select to authenticated using (public.sou_membro(carteira_id));
create policy "anotar gasto na minha carteira" on public.gastos
  for insert to authenticated with check (public.sou_membro(carteira_id) and criado_por = auth.uid());
create policy "mudar gasto da minha carteira" on public.gastos
  for update to authenticated using (public.sou_membro(carteira_id)) with check (public.sou_membro(carteira_id));
create policy "apagar gasto da minha carteira" on public.gastos
  for delete to authenticated using (public.sou_membro(carteira_id));

create policy "ver convites da minha carteira" on public.convites
  for select to authenticated using (public.sou_membro(carteira_id));
create policy "criar convite da minha carteira" on public.convites
  for insert to authenticated with check (public.sou_membro(carteira_id) and criado_por = auth.uid());
create policy "apagar convite da minha carteira" on public.convites
  for delete to authenticated using (public.sou_membro(carteira_id));

-- Só quem entrou na conta usa as tabelas; visitante (anon) não vê nada.
revoke all on public.carteiras, public.membros, public.categorias, public.gastos, public.convites from anon;
grant select on public.carteiras to authenticated;
grant select, update, delete on public.membros to authenticated;
grant select, insert, update, delete on public.categorias, public.gastos to authenticated;
grant select, insert, delete on public.convites to authenticated;


-- ---------- 4. FUNÇÕES QUE O APP CHAMA ----------

-- Abre a carteira da pessoa. Se ela ainda não tem, cria uma com as 5 categorias.
-- Se ela está em mais de uma (a dela e a do casal), usa a que entrou por último.
create function public.minha_carteira(p_nome text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
  c  uuid;
begin
  if eu is null then raise exception 'Sua sessão expirou. Entre de novo.'; end if;

  select carteira_id into c from public.membros
   where usuario_id = eu order by entrou_em desc limit 1;

  if c is null then
    insert into public.carteiras default values returning id into c;
    insert into public.membros (carteira_id, usuario_id, nome) values (c, eu, left(coalesce(p_nome, ''), 40));
    insert into public.categorias (carteira_id, nome, limite, cor, fixa, ordem) values
      (c, 'Mercado',     300, '#D4A64A', false, 1),
      (c, 'Transporte',  150, '#5B8DB8', false, 2),
      (c, 'Comida fora', 100, '#C8643B', false, 3),
      (c, 'Lazer',       150, '#9B6BD3', false, 4),
      (c, 'Outros',      100, '#9C8A7A', true,  99);
  end if;
  return c;
end $$;

-- Mostra quem fez o convite (pra tela "Fulana te chamou pra dividir a carteira").
create function public.ver_convite(p_codigo text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(m.nome, ''), 'Alguém')
    from public.convites v
    join public.membros m on m.carteira_id = v.carteira_id and m.usuario_id = v.criado_por
   where v.codigo = p_codigo and v.usado_por is null and v.expira_em > now()
$$;

-- Aceita o convite: a pessoa vira membro da carteira de quem convidou.
create function public.aceitar_convite(p_codigo text, p_nome text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
  v  public.convites;
begin
  if eu is null then raise exception 'Sua sessão expirou. Entre de novo.'; end if;

  select * into v from public.convites where codigo = p_codigo for update;
  if v is null or v.usado_por is not null or v.expira_em <= now() then
    raise exception 'Esse convite não vale mais. Peça um link novo.';
  end if;
  if v.criado_por = eu then
    raise exception 'Esse convite é seu. Mande o link pra outra pessoa.';
  end if;
  if exists (select 1 from public.membros where carteira_id = v.carteira_id and usuario_id = eu) then
    return v.carteira_id; -- já está nela
  end if;
  if (select count(*) from public.membros where carteira_id = v.carteira_id) >= 2 then
    raise exception 'Essa carteira já tem duas pessoas.';
  end if;

  insert into public.membros (carteira_id, usuario_id, nome) values (v.carteira_id, eu, left(coalesce(p_nome, ''), 40));
  update public.convites set usado_por = eu where codigo = p_codigo;
  return v.carteira_id;
end $$;

revoke execute on function public.sou_membro(uuid), public.minha_carteira(text),
  public.ver_convite(text), public.aceitar_convite(text, text) from public, anon;
grant execute on function public.sou_membro(uuid), public.minha_carteira(text),
  public.aceitar_convite(text, text) to authenticated;
-- ver_convite também pra quem ainda não entrou (só devolve o nome de quem convidou)
grant execute on function public.ver_convite(text) to anon, authenticated;


-- ---------- 5. TEMPO REAL ----------
-- Quando um anota, o celular do outro atualiza sozinho.
alter publication supabase_realtime add table public.gastos, public.categorias, public.membros;
