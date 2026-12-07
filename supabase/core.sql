-- =====================================================================
-- APEX — Schéma de base : synchro, profils publics, amis, défis
-- Tables : apex_data, profiles, friendships, challenges, challenge_members
-- Fonctions appelées par l'appli : search_profiles, friends_overview, challenge_people
--
-- ORDRE D'EXÉCUTION sur une base NEUVE (SQL Editor → New query → coller → Run) :
--   1. core.sql   (ce fichier)      4. chat-images.sql
--   2. exercises.sql                5. ranks.sql
--   3. chat.sql                     6. rgpd.sql
--
-- Rejouable sans risque : « if not exists » pour les tables, règles (policies) supprimées
-- puis recréées, fonctions remplacées.
--
-- ⚠️ BASE DÉJÀ EN PRODUCTION : les tables existent déjà, ce fichier ne les modifie pas
-- (il ajoute seulement les contraintes et règles manquantes). Avant de le lancer :
--   • comparez avec votre schéma réel (Dashboard → Database → Tables / Functions) ;
--   • si vos tables utilisent des id de type uuid au lieu de bigint, adaptez les types
--     des fonctions challenge_people / friends_overview, sinon « Run » s'arrêtera sur
--     une erreur (sans rien casser : tout est dans une transaction) ;
--   • supprimez les anciennes règles trop larges (Authentication → Policies) : les règles
--     Postgres s'additionnent, une ancienne règle permissive resterait active.
--
-- Principe de sécurité : la clé publique Supabase est visible dans le navigateur, donc
-- TOUT passe par la Row Level Security. Les données des autres comptes ne sont lisibles
-- que via les fonctions ci-dessous, qui ne renvoient que pseudo + stats partagées
-- (jamais l'e-mail ni apex_data).
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1) apex_data : sauvegarde complète de l'appli (une ligne par compte)
-- ---------------------------------------------------------------------
create table if not exists public.apex_data (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.apex_data drop constraint if exists apex_data_size;
alter table public.apex_data add constraint apex_data_size check (pg_column_size(data) < 5000000) not valid;

alter table public.apex_data enable row level security;
drop policy if exists "apex_data : lire mes données" on public.apex_data;
drop policy if exists "apex_data : créer mes données" on public.apex_data;
drop policy if exists "apex_data : modifier mes données" on public.apex_data;
drop policy if exists "apex_data : supprimer mes données" on public.apex_data;
create policy "apex_data : lire mes données" on public.apex_data for select to authenticated using (user_id = auth.uid());
create policy "apex_data : créer mes données" on public.apex_data for insert to authenticated with check (user_id = auth.uid());
create policy "apex_data : modifier mes données" on public.apex_data for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "apex_data : supprimer mes données" on public.apex_data for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 2) profiles : pseudo public + stats résumées (seulement si share = true)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  pseudo     text,
  share      boolean not null default false,
  stats      jsonb,
  updated_at timestamptz not null default now()
);
-- Nom de contrainte « pseudo_format » : l'appli le reconnaît pour afficher un message clair.
alter table public.profiles drop constraint if exists pseudo_format;
alter table public.profiles add constraint pseudo_format check (pseudo is null or pseudo ~ '^[A-Za-z0-9_.-]{3,20}$') not valid;
alter table public.profiles drop constraint if exists profiles_stats_size;
alter table public.profiles add constraint profiles_stats_size check (stats is null or pg_column_size(stats) < 1000000) not valid;
-- Un pseudo est unique sans tenir compte des majuscules (« Nave » = « nave »).
create unique index if not exists profiles_pseudo_lower_uniq on public.profiles (lower(pseudo)) where pseudo is not null;

alter table public.profiles enable row level security;
drop policy if exists "profiles : lire mon profil" on public.profiles;
drop policy if exists "profiles : créer mon profil" on public.profiles;
drop policy if exists "profiles : modifier mon profil" on public.profiles;
drop policy if exists "profiles : supprimer mon profil" on public.profiles;
create policy "profiles : lire mon profil" on public.profiles for select to authenticated using (id = auth.uid());
create policy "profiles : créer mon profil" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "profiles : modifier mon profil" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles : supprimer mon profil" on public.profiles for delete to authenticated using (id = auth.uid());

-- ---------------------------------------------------------------------
-- 3) friendships : demandes d'amis (pending → accepted)
-- ---------------------------------------------------------------------
create table if not exists public.friendships (
  id         bigint generated always as identity primary key,
  requester  uuid not null references auth.users(id) on delete cascade,
  addressee  uuid not null references auth.users(id) on delete cascade,
  status     text not null default 'pending',
  created_at timestamptz not null default now()
);
alter table public.friendships drop constraint if exists friendships_status_check;
alter table public.friendships add constraint friendships_status_check check (status in ('pending', 'accepted')) not valid;
alter table public.friendships drop constraint if exists friendships_not_self;
alter table public.friendships add constraint friendships_not_self check (requester <> addressee) not valid;
-- Une seule relation par paire, quel que soit le sens de la demande.
create unique index if not exists friendships_pair_uniq on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists friendships_addressee_idx on public.friendships (addressee);

alter table public.friendships enable row level security;
drop policy if exists "friendships : voir mes relations" on public.friendships;
drop policy if exists "friendships : envoyer une demande" on public.friendships;
drop policy if exists "friendships : accepter une demande reçue" on public.friendships;
drop policy if exists "friendships : supprimer une relation" on public.friendships;
create policy "friendships : voir mes relations" on public.friendships for select to authenticated
  using (auth.uid() in (requester, addressee));
create policy "friendships : envoyer une demande" on public.friendships for insert to authenticated
  with check (requester = auth.uid() and status = 'pending');
create policy "friendships : accepter une demande reçue" on public.friendships for update to authenticated
  using (addressee = auth.uid()) with check (addressee = auth.uid() and status = 'accepted');
create policy "friendships : supprimer une relation" on public.friendships for delete to authenticated
  using (auth.uid() in (requester, addressee));
-- Seule la colonne « status » est modifiable : impossible de changer qui a demandé qui.
revoke update on public.friendships from authenticated, anon;
grant update (status) on public.friendships to authenticated;

-- Deux comptes sont-ils amis ? (aussi défini dans chat.sql, identique)
create or replace function public.are_friends(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a))
  )
$$;
revoke all on function public.are_friends(uuid, uuid) from public, anon;
grant execute on function public.are_friends(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 4) challenges + challenge_members : défis entre amis
-- ---------------------------------------------------------------------
create table if not exists public.challenges (
  id         bigint generated always as identity primary key,
  owner      uuid not null references auth.users(id) on delete cascade,
  title      text not null,
  metric     text not null,
  ex_key     text,
  start_at   date not null,
  end_at     date not null,
  created_at timestamptz not null default now()
);
alter table public.challenges drop constraint if exists challenges_title_check;
alter table public.challenges add constraint challenges_title_check check (char_length(btrim(title)) between 1 and 80) not valid;
alter table public.challenges drop constraint if exists challenges_metric_check;
alter table public.challenges add constraint challenges_metric_check check (metric in ('volume', 'sessions', 'sets', 'e1rm')) not valid;
alter table public.challenges drop constraint if exists challenges_e1rm_needs_ex;
alter table public.challenges add constraint challenges_e1rm_needs_ex check (metric <> 'e1rm' or ex_key is not null) not valid;
alter table public.challenges drop constraint if exists challenges_dates_check;
alter table public.challenges add constraint challenges_dates_check check (end_at >= start_at and end_at <= start_at + 366) not valid;
create index if not exists challenges_owner_idx on public.challenges (owner);

create table if not exists public.challenge_members (
  challenge_id bigint not null references public.challenges(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  status       text not null default 'invited',
  created_at   timestamptz not null default now(),
  primary key (challenge_id, user_id)
);
alter table public.challenge_members drop constraint if exists challenge_members_status_check;
alter table public.challenge_members add constraint challenge_members_status_check check (status in ('invited', 'joined')) not valid;
create index if not exists challenge_members_user_idx on public.challenge_members (user_id);

-- Fonctions d'aide (security definer : évite la récursion entre les règles des deux tables).
create or replace function public.is_challenge_owner(cid bigint)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.challenges c where c.id = cid and c.owner = auth.uid())
$$;
create or replace function public.is_challenge_member(cid bigint)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.challenge_members m where m.challenge_id = cid and m.user_id = auth.uid())
$$;
revoke all on function public.is_challenge_owner(bigint) from public, anon;
revoke all on function public.is_challenge_member(bigint) from public, anon;
grant execute on function public.is_challenge_owner(bigint) to authenticated;
grant execute on function public.is_challenge_member(bigint) to authenticated;

alter table public.challenges enable row level security;
drop policy if exists "challenges : voir mes défis" on public.challenges;
drop policy if exists "challenges : créer un défi" on public.challenges;
drop policy if exists "challenges : supprimer mon défi" on public.challenges;
create policy "challenges : voir mes défis" on public.challenges for select to authenticated
  using (owner = auth.uid() or public.is_challenge_member(id));
create policy "challenges : créer un défi" on public.challenges for insert to authenticated
  with check (owner = auth.uid());
create policy "challenges : supprimer mon défi" on public.challenges for delete to authenticated
  using (owner = auth.uid());

alter table public.challenge_members enable row level security;
drop policy if exists "challenge_members : voir" on public.challenge_members;
drop policy if exists "challenge_members : rejoindre mon défi ou inviter un ami" on public.challenge_members;
drop policy if exists "challenge_members : accepter une invitation" on public.challenge_members;
drop policy if exists "challenge_members : quitter" on public.challenge_members;
create policy "challenge_members : voir" on public.challenge_members for select to authenticated
  using (user_id = auth.uid() or public.is_challenge_owner(challenge_id) or public.is_challenge_member(challenge_id));
-- Le créateur s'inscrit lui-même (joined) et ne peut inviter (invited) que des amis acceptés.
create policy "challenge_members : rejoindre mon défi ou inviter un ami" on public.challenge_members for insert to authenticated
  with check (
    public.is_challenge_owner(challenge_id) and (
      (user_id = auth.uid() and status = 'joined')
      or (user_id <> auth.uid() and status = 'invited' and public.are_friends(auth.uid(), user_id))
    )
  );
create policy "challenge_members : accepter une invitation" on public.challenge_members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and status = 'joined');
create policy "challenge_members : quitter" on public.challenge_members for delete to authenticated
  using (user_id = auth.uid());
revoke update on public.challenge_members from authenticated, anon;
grant update (status) on public.challenge_members to authenticated;

-- ---------------------------------------------------------------------
-- 5) Fonctions RPC (security definer, filtrées sur auth.uid())
-- ---------------------------------------------------------------------

-- Recherche par début de pseudo (2 caractères min., 20 résultats max., jamais soi-même).
create or replace function public.search_profiles(q text)
returns table (id uuid, pseudo text)
language sql stable security definer set search_path = public as $$
  select p.id, p.pseudo
  from public.profiles p
  where auth.uid() is not null
    and char_length(btrim(coalesce(q, ''))) >= 2
    and p.pseudo is not null
    and p.id <> auth.uid()
    and lower(p.pseudo) like replace(replace(replace(lower(btrim(q)), '\', '\\'), '%', '\%'), '_', '\_') || '%'
  order by lower(p.pseudo)
  limit 20
$$;
revoke all on function public.search_profiles(text) from public, anon;
grant execute on function public.search_profiles(text) to authenticated;

-- Mes relations : amis et demandes. Stats visibles seulement pour un ami accepté qui partage.
create or replace function public.friends_overview()
returns table (friendship_id bigint, other_id uuid, pseudo text, status text, incoming boolean, stats jsonb)
language sql stable security definer set search_path = public as $$
  select f.id,
         o.other_id,
         p.pseudo,
         f.status,
         (f.addressee = auth.uid()) as incoming,
         case when f.status = 'accepted' and p.share then p.stats end as stats
  from public.friendships f
  cross join lateral (select case when f.requester = auth.uid() then f.addressee else f.requester end as other_id) o
  left join public.profiles p on p.id = o.other_id
  where auth.uid() in (f.requester, f.addressee)
  order by p.pseudo
$$;
revoke all on function public.friends_overview() from public, anon;
grant execute on function public.friends_overview() to authenticated;

-- Participants d'un défi (réservé au créateur et aux participants / invités).
-- Stats renvoyées seulement pour les comptes qui ont choisi de les partager.
create or replace function public.challenge_people(cid bigint)
returns table (user_id uuid, pseudo text, status text, stats jsonb)
language sql stable security definer set search_path = public as $$
  select m.user_id, p.pseudo, m.status, case when p.share or m.user_id = auth.uid() then p.stats end as stats
  from public.challenge_members m
  left join public.profiles p on p.id = m.user_id
  where m.challenge_id = cid
    and (public.is_challenge_owner(cid) or public.is_challenge_member(cid))
$$;
revoke all on function public.challenge_people(bigint) from public, anon;
grant execute on function public.challenge_people(bigint) to authenticated;

commit;
