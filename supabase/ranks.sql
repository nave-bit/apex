-- =====================================================================
-- APEX — Rangs par muscle (défis de passage) : schéma de référence
-- ---------------------------------------------------------------------
-- L'appli est « local d'abord » : l'état des rangs vit dans localStorage
-- (clé apex_ranks) et est synchronisé dans apex_data.data comme le reste.
-- Ce script ajoute la version NORMALISÉE côté serveur, utile pour :
--   • régler les défis depuis le tableau de bord Supabase (rank_challenge_slots) ;
--   • des classements / vérifications serveur (user_muscle_ranks, rank_attempts).
-- Rejouable sans risque.
-- =====================================================================

-- 1) Échelle des rangs (ordre fixe)
create table if not exists public.rank_tiers (
  idx    int primary key check (idx between 0 and 7),
  key    text unique not null,
  label  text not null
);
insert into public.rank_tiers (idx, key, label) values
  (0,'bronze','Bronze'),(1,'argent','Argent'),(2,'or','Or'),(3,'platine','Platine'),
  (4,'diamant','Diamant'),(5,'maitre','Maître'),(6,'grandmaitre','Grand Maître'),(7,'challenger','Challenger')
on conflict (idx) do update set key = excluded.key, label = excluded.label;

-- 2) Défis : 10 exercices par muscle et par rang visé (to_tier = 1..7)
--    kind : load (x × PDC × reps) | bwload (PDC + lest x × PDC × reps) | reps | time
create table if not exists public.rank_challenge_slots (
  muscle   text not null references public.muscle_groups(key) on update cascade,
  to_tier  int  not null references public.rank_tiers(idx) check (to_tier >= 1),
  position int  not null check (position between 1 and 10),
  exercise text not null references public.exercises(key) on update cascade,
  kind     text not null check (kind in ('load','bwload','reps','time')),
  reps     int  check (reps > 0),
  x        real check (x >= 0),           -- multiple du poids de corps
  secs     int  check (secs > 0),
  primary key (muscle, to_tier, position),
  check ((kind = 'time' and secs is not null) or (kind = 'reps' and reps is not null)
      or (kind in ('load','bwload') and reps is not null and x is not null))
);

-- 3) Réglages globaux (une ligne par paramètre de RANK_SETTINGS)
create table if not exists public.rank_settings (
  key   text primary key,
  value jsonb not null
);

-- 4) Rang de chaque utilisateur par muscle
create table if not exists public.user_muscle_ranks (
  user_id    uuid not null references auth.users(id) on delete cascade,
  muscle     text not null references public.muscle_groups(key),
  tier_idx   int  not null default 0 references public.rank_tiers(idx),
  ranked_at  timestamptz,                 -- null = « Non classé »
  legacy     jsonb,                       -- ancien rang (migration), pour mémoire
  updated_at timestamptz not null default now(),
  primary key (user_id, muscle)
);

-- 5) Tentatives de défi (en cours et terminées)
create table if not exists public.rank_attempts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  muscle      text not null references public.muscle_groups(key),
  to_tier     int  not null references public.rank_tiers(idx),
  started_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  ended_at    timestamptz,
  result      text check (result in ('success','failed','abandoned')),
  bodyweight  real not null,              -- poids figé au lancement
  targets     jsonb not null,             -- les 10 objectifs figés (kg calculés)
  validated   jsonb not null default '{}'::jsonb  -- { exercise_key: { at, session_id, set } }
);
create unique index if not exists rank_attempts_one_active
  on public.rank_attempts (user_id, muscle) where ended_at is null;

-- Sécurité
alter table public.rank_tiers enable row level security;
alter table public.rank_challenge_slots enable row level security;
alter table public.rank_settings enable row level security;
alter table public.user_muscle_ranks enable row level security;
alter table public.rank_attempts enable row level security;

drop policy if exists "tiers lisibles" on public.rank_tiers;
create policy "tiers lisibles" on public.rank_tiers for select to anon, authenticated using (true);
drop policy if exists "défis lisibles" on public.rank_challenge_slots;
create policy "défis lisibles" on public.rank_challenge_slots for select to anon, authenticated using (true);
drop policy if exists "réglages lisibles" on public.rank_settings;
create policy "réglages lisibles" on public.rank_settings for select to anon, authenticated using (true);
grant select on public.rank_tiers, public.rank_challenge_slots, public.rank_settings to anon, authenticated;

-- Rangs et tentatives : chacun lit les siens. L'écriture est réservée au serveur
-- (service role / Edge Function) pour qu'un client ne puisse pas s'attribuer un rang.
drop policy if exists "mes rangs" on public.user_muscle_ranks;
create policy "mes rangs" on public.user_muscle_ranks for select to authenticated using (user_id = auth.uid());
drop policy if exists "mes tentatives" on public.rank_attempts;
create policy "mes tentatives" on public.rank_attempts for select to authenticated using (user_id = auth.uid());
grant select on public.user_muscle_ranks, public.rank_attempts to authenticated;
