-- =====================================================================
-- BLIND DATE LIVE — schéma Supabase (migration 0001)
--
-- Remplace : server/src/db/schema.sql (users/sessions maison) ET le
-- localStorage du frontend. Les comptes sont gérés par Supabase Auth
-- (email + mot de passe, Google) ; `public.profiles` porte le profil.
--
-- Sécurité :
--  * RLS activé sur toutes les tables.
--  * Tables du moteur de jeu (games, game_questions, game_sessions,
--    audit_logs) : AUCUN accès client. Seul le serveur Express (rôle
--    postgres, qui contourne la RLS) les lit — les clés de réponse ne
--    quittent jamais le serveur.
--  * Le cycle de vie du duo passe par des fonctions RPC (SECURITY DEFINER).
-- =====================================================================

-- ---------- Profils (1 ligne par compte auth.users) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  first_name text not null default '',
  birth_date date,
  gender text not null default '' check (gender in ('', 'femme', 'homme', 'autre')),
  city text not null default '',
  avatar_url text not null default '',
  bio text not null default '',
  interests text[] not null default '{}',
  discovery text not null default '',
  notif jsonb not null default '{"games":true,"duo":true,"results":true,"live":true}',
  onboarding_step int not null default 0,
  onboarding_done boolean not null default false,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

-- Création automatique du profil à l'inscription (email OU Google).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  fname text;
begin
  fname := coalesce(
    nullif(meta ->> 'given_name', ''),
    nullif(split_part(coalesce(meta ->> 'full_name', meta ->> 'name', ''), ' ', 1), ''),
    '');
  insert into public.profiles (id, email, first_name, avatar_url)
  values (new.id, coalesce(new.email, ''), fname, coalesce(meta ->> 'avatar_url', meta ->> 'picture', ''))
  on conflict (id) do nothing;
  return new;
end $$;

create or replace function public.handle_user_email_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email) execute function public.handle_user_email_change();

-- ---------- Duos ----------
-- status : pending (code créé) → awaiting_confirm (un partenaire a saisi le code)
--          → active (confirmé par le créateur) → ended. suspended/standby : réservés à l'admin.
create table if not exists public.duos (
  id serial primary key,
  code char(6) unique not null,
  name text not null default '',
  photo_url text not null default '',
  owner_id uuid not null references public.profiles(id),
  partner_id uuid references public.profiles(id),
  status text not null default 'pending'
    check (status in ('pending', 'awaiting_confirm', 'active', 'suspended', 'standby', 'ended')),
  code_expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  activated_at timestamptz,
  ended_at timestamptz,
  log jsonb not null default '[]'::jsonb,
  check (partner_id is null or partner_id <> owner_id)
);
create unique index if not exists one_open_duo_owner on public.duos(owner_id) where status <> 'ended';
create unique index if not exists one_open_duo_partner on public.duos(partner_id) where status <> 'ended' and partner_id is not null;

-- ---------- Moteur de jeu (serveur uniquement) ----------
create table if not exists public.games (
  id serial primary key, slug text not null, version int not null default 1, type text not null,
  name text not null, config jsonb not null default '{}', archived boolean not null default false,
  unique (slug, version));
create table if not exists public.game_questions (
  id serial primary key, game_id int not null references public.games(id), payload jsonb not null,
  answer_key jsonb, active boolean not null default true);
create table if not exists public.competition_days (
  id serial primary key, game_id int not null references public.games(id), week_id text not null,
  modifier text not null default 'classic', opens_at timestamptz not null, closes_at timestamptz not null,
  check (closes_at = opens_at + interval '24 hours'), unique (game_id, opens_at));
create table if not exists public.game_sessions (
  id serial primary key, day_id int not null references public.competition_days(id), duo_id int not null references public.duos(id),
  user_id uuid not null references public.profiles(id), status text not null default 'in_progress' check (status in ('in_progress', 'submitted')),
  answers jsonb not null default '{}', wager int not null default 0, started_at timestamptz not null default now(), submitted_at timestamptz,
  unique (day_id, user_id));
create table if not exists public.duo_results (
  id serial primary key, day_id int not null references public.competition_days(id), duo_id int not null references public.duos(id),
  status text not null, raw_score int not null default 0, final_score int not null default 0, eliminated boolean not null default false,
  detail jsonb not null default '{}', computed_at timestamptz not null default now(), unique (day_id, duo_id));
create table if not exists public.xp_ledger (
  id serial primary key, duo_id int not null references public.duos(id), delta int not null, reason text not null,
  idem_key text unique not null, created_at timestamptz not null default now());
create table if not exists public.weekly_freezes (
  week_id text primary key, frozen_at timestamptz not null, snapshot jsonb not null);
create table if not exists public.qualifications (
  id serial primary key, week_id text not null references public.weekly_freezes(week_id), duo_id int not null references public.duos(id),
  rank int not null, status text not null default 'qualified', unique (week_id, duo_id), unique (week_id, rank));
create table if not exists public.audit_logs (
  id serial primary key, actor_id uuid, action text not null, detail jsonb not null default '{}', at timestamptz not null default now());

-- ---------- Contenu social du duo (ex-localStorage) ----------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  duo_id int not null references public.duos(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 2000),
  photo_url text,
  read_by uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  check (body <> '' or photo_url is not null));
create index if not exists messages_duo_idx on public.messages(duo_id, created_at);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  duo_id int not null references public.duos(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 2000),
  photo_url text,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  check (body <> '' or photo_url is not null));
create index if not exists posts_duo_idx on public.posts(duo_id, created_at);

create table if not exists public.event_registrations (
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, event_id));

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id text not null, amount int not null check (amount >= 0), operator text not null, phone text not null,
  status text not null default 'failed' check (status in ('failed', 'pending', 'paid')),
  reason text not null default '',
  created_at timestamptz not null default now());

-- ---------- Fonctions utilitaires ----------
create or replace function public.duo_log_entry(p_text text) returns jsonb
language sql stable as $$
  select jsonb_build_object('at', (extract(epoch from clock_timestamp()) * 1000)::bigint, 'text', p_text) $$;

create or replace function public.is_duo_member(p_duo int) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from duos d where d.id = p_duo and (select auth.uid()) in (d.owner_id, d.partner_id)) $$;

-- Membre d'un duo confirmé (messagerie, timeline).
create or replace function public.is_confirmed_duo_member(p_duo int) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from duos d where d.id = p_duo and d.status in ('active', 'suspended', 'standby')
                   and (select auth.uid()) in (d.owner_id, d.partner_id)) $$;

create or replace function public.new_duo_code() returns text
language plpgsql volatile set search_path = public as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32 symboles, sans 0/O/1/I
  v_code text; i int; r bytea;
begin
  loop
    r := uuid_send(gen_random_uuid()); v_code := '';
    for i in 0..5 loop v_code := v_code || substr(alphabet, 1 + (get_byte(r, i) % 32), 1); end loop;
    exit when not exists (select 1 from duos where code = v_code);
  end loop;
  return v_code;
end $$;

-- ---------- RPC : cycle de vie du duo ----------
create or replace function public.create_duo(p_name text default '') returns public.duos
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); d public.duos;
begin
  if uid is null then raise exception 'Non authentifié'; end if;
  if exists (select 1 from duos where status <> 'ended' and uid in (owner_id, partner_id)) then
    raise exception 'Vous appartenez déjà à un duo actif.'; end if;
  insert into duos(code, name, owner_id, code_expires_at, log)
  values (new_duo_code(), coalesce(p_name, ''), uid, now() + interval '48 hours', jsonb_build_array(duo_log_entry('Duo créé')))
  returning * into d;
  return d;
end $$;

-- Aperçu avant de rejoindre : renvoie le prénom du créateur.
create or replace function public.lookup_duo_code(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare d public.duos; fname text;
begin
  if auth.uid() is null then raise exception 'Non authentifié'; end if;
  select * into d from duos where code = upper(btrim(p_code)) and status = 'pending';
  if not found then raise exception 'Code invalide ou déjà utilisé.'; end if;
  if d.code_expires_at < now() then raise exception 'Ce code a expiré. Demandez-en un nouveau à votre partenaire.'; end if;
  select first_name into fname from profiles where id = d.owner_id;
  return coalesce(nullif(fname, ''), 'votre partenaire');
end $$;

create or replace function public.request_join(p_code text) returns public.duos
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); d public.duos;
begin
  if uid is null then raise exception 'Non authentifié'; end if;
  if exists (select 1 from duos where status <> 'ended' and uid in (owner_id, partner_id)) then
    raise exception 'Vous appartenez déjà à un duo actif.'; end if;
  select * into d from duos where code = upper(btrim(p_code)) and status in ('pending', 'awaiting_confirm') for update;
  if not found then raise exception 'Code invalide ou déjà utilisé.'; end if;
  if d.status = 'awaiting_confirm' then raise exception 'Une demande est déjà en attente pour ce duo.'; end if;
  if d.code_expires_at < now() then raise exception 'Ce code a expiré. Demandez-en un nouveau à votre partenaire.'; end if;
  update duos set partner_id = uid, status = 'awaiting_confirm', log = log || duo_log_entry('Demande d’association reçue')
   where id = d.id returning * into d;
  return d;
end $$;

create or replace function public.respond_request(p_accept boolean) returns public.duos
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); d public.duos;
begin
  select * into d from duos where owner_id = uid and status = 'awaiting_confirm' for update;
  if not found then raise exception 'Aucune demande en attente.'; end if;
  if p_accept then
    update duos set status = 'active', activated_at = now(), log = log || duo_log_entry('Duo confirmé par les deux partenaires')
     where id = d.id returning * into d;
  else
    update duos set status = 'pending', partner_id = null, log = log || duo_log_entry('Demande refusée')
     where id = d.id returning * into d;
  end if;
  return d;
end $$;

create or replace function public.cancel_request() returns void
language plpgsql security definer set search_path = public as $$
begin
  update duos set status = 'pending', partner_id = null, log = log || duo_log_entry('Demande annulée')
   where partner_id = auth.uid() and status = 'awaiting_confirm';
end $$;

create or replace function public.renew_code() returns public.duos
language plpgsql security definer set search_path = public as $$
declare d public.duos;
begin
  update duos set code = new_duo_code(), code_expires_at = now() + interval '48 hours', log = log || duo_log_entry('Nouveau code généré')
   where owner_id = auth.uid() and status = 'pending' returning * into d;
  if not found then raise exception 'Aucun duo en attente de partenaire.'; end if;
  return d;
end $$;

create or replace function public.leave_duo() returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  update duos set status = 'ended', ended_at = now(), log = log || duo_log_entry('Duo quitté')
   where status <> 'ended' and (owner_id = uid or (partner_id = uid and status <> 'awaiting_confirm'));
end $$;

-- Infos minimales du partenaire (jamais l'email, la date de naissance ni les réglages).
create or replace function public.duo_mates()
returns table (id uuid, first_name text, city text, avatar_url text, bio text)
language sql stable security definer set search_path = public as $$
  select p.id, p.first_name, p.city, p.avatar_url, p.bio
    from profiles p
   where p.id <> (select auth.uid())
     and exists (select 1 from duos d where d.status <> 'ended'
                  and ((d.owner_id = (select auth.uid()) and d.partner_id = p.id)
                    or (d.partner_id = (select auth.uid()) and d.owner_id = p.id))) $$;

create or replace function public.mark_messages_read(p_duo int) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if not is_confirmed_duo_member(p_duo) then return; end if;
  update messages set read_by = array_append(read_by, uid)
   where duo_id = p_duo and not (uid = any (read_by));
end $$;

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.duos enable row level security;
alter table public.messages enable row level security;
alter table public.posts enable row level security;
alter table public.event_registrations enable row level security;
alter table public.transactions enable row level security;
alter table public.duo_results enable row level security;
alter table public.xp_ledger enable row level security;
alter table public.weekly_freezes enable row level security;
alter table public.qualifications enable row level security;
alter table public.competition_days enable row level security;
-- Moteur de jeu : RLS sans aucune politique = refus total côté client.
alter table public.games enable row level security;
alter table public.game_questions enable row level security;
alter table public.game_sessions enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated using (id = (select auth.uid()));
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists duos_select_member on public.duos;
create policy duos_select_member on public.duos for select to authenticated
  using ((select auth.uid()) in (owner_id, partner_id));
drop policy if exists duos_update_member on public.duos;
create policy duos_update_member on public.duos for update to authenticated
  using ((select auth.uid()) in (owner_id, partner_id) and status in ('active', 'suspended', 'standby'))
  with check ((select auth.uid()) in (owner_id, partner_id));

drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages for select to authenticated using (public.is_confirmed_duo_member(duo_id));
drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and public.is_confirmed_duo_member(duo_id));

drop policy if exists posts_select on public.posts;
create policy posts_select on public.posts for select to authenticated using (public.is_confirmed_duo_member(duo_id));
drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts for insert to authenticated
  with check (author_id = (select auth.uid()) and public.is_confirmed_duo_member(duo_id));
drop policy if exists posts_update on public.posts;
create policy posts_update on public.posts for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
drop policy if exists posts_delete on public.posts;
create policy posts_delete on public.posts for delete to authenticated using (author_id = (select auth.uid()));

drop policy if exists events_own on public.event_registrations;
create policy events_own on public.event_registrations for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists tx_select_own on public.transactions;
create policy tx_select_own on public.transactions for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists tx_insert_own on public.transactions;
create policy tx_insert_own on public.transactions for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'failed');

drop policy if exists results_select on public.duo_results;
create policy results_select on public.duo_results for select to authenticated using (public.is_duo_member(duo_id));
drop policy if exists xp_select on public.xp_ledger;
create policy xp_select on public.xp_ledger for select to authenticated using (public.is_duo_member(duo_id));
drop policy if exists freezes_select on public.weekly_freezes;
create policy freezes_select on public.weekly_freezes for select to authenticated using (true);
drop policy if exists quals_select on public.qualifications;
create policy quals_select on public.qualifications for select to authenticated using (true);
drop policy if exists days_select on public.competition_days;
create policy days_select on public.competition_days for select to authenticated using (true);

-- ---------- Privilèges (par défaut Supabase donne tout à anon/authenticated) ----------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant usage on schema public to authenticated;
grant select on public.profiles, public.duos, public.messages, public.posts, public.transactions,
  public.event_registrations, public.duo_results, public.xp_ledger, public.weekly_freezes,
  public.qualifications, public.competition_days to authenticated;
-- Le rôle (user/admin) n'est PAS modifiable par le client.
grant update (first_name, birth_date, gender, city, avatar_url, bio, interests, discovery, notif, onboarding_step, onboarding_done)
  on public.profiles to authenticated;
grant update (name, photo_url) on public.duos to authenticated;
grant insert on public.messages, public.transactions to authenticated;
grant insert, update, delete on public.posts to authenticated;
grant insert, delete on public.event_registrations to authenticated;

grant execute on function public.create_duo(text), public.lookup_duo_code(text), public.request_join(text),
  public.respond_request(boolean), public.cancel_request(), public.renew_code(), public.leave_duo(),
  public.duo_mates(), public.mark_messages_read(int), public.is_duo_member(int), public.is_confirmed_duo_member(int)
  to authenticated;

-- ---------- Temps réel (chat, duo, timeline) ----------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.messages; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.posts; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.duos; exception when duplicate_object then null; end;
  end if;
end $$;
