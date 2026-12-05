-- =====================================================================
-- APEX — Rangs : schéma de référence (FACULTATIF)
-- ---------------------------------------------------------------------
-- L'appli est « local d'abord » : les rangs sont recalculés sur l'appareil
-- à partir des records et de l'historique (apex_lifts, apex_history), et
-- les dates d'obtention sont dans apex_ranks (synchronisé dans apex_data).
-- Ce script permet, si besoin, de régler les conditions depuis Supabase
-- et de publier le rang global pour des classements côté serveur.
-- Rejouable sans risque.
-- =====================================================================

-- 1) Échelle des rangs + nombre d'exercices au niveau du rang pour l'obtenir
create table if not exists public.rank_tiers (
  idx            int primary key check (idx between 0 and 7),
  key            text unique not null,
  label          text not null,
  exercises_need int not null default 0      -- ex. 15 exos niveau Diamant pour être Diamant
);
insert into public.rank_tiers (idx, key, label, exercises_need) values
  (0,'bronze','Bronze',0),(1,'argent','Argent',5),(2,'or','Or',8),(3,'platine','Platine',12),
  (4,'diamant','Diamant',15),(5,'maitre','Maître',18),(6,'grandmaitre','Grand Maître',20),(7,'challenger','Challenger',22)
on conflict (idx) do update set key = excluded.key, label = excluded.label, exercises_need = excluded.exercises_need;

-- 2) Rang global publié par utilisateur (écrit par le serveur uniquement)
create table if not exists public.user_ranks (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  tier_idx   int references public.rank_tiers(idx),   -- null = « Non classé »
  counts     jsonb not null default '{}'::jsonb,       -- { "diamant": 8, "platine": 14, ... }
  dates      jsonb not null default '{}'::jsonb,       -- date du 1er passage dans chaque rang
  updated_at timestamptz not null default now()
);

alter table public.rank_tiers enable row level security;
alter table public.user_ranks enable row level security;
drop policy if exists "tiers lisibles" on public.rank_tiers;
create policy "tiers lisibles" on public.rank_tiers for select to anon, authenticated using (true);
drop policy if exists "mon rang" on public.user_ranks;
create policy "mon rang" on public.user_ranks for select to authenticated using (user_id = auth.uid());
grant select on public.rank_tiers to anon, authenticated;
grant select on public.user_ranks to authenticated;

-- Nettoyage des tables de l'ancienne version « défis » si elles ont été créées
drop table if exists public.rank_attempts;
drop table if exists public.rank_challenge_slots;
drop table if exists public.rank_settings;
drop table if exists public.user_muscle_ranks;
