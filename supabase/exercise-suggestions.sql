-- =====================================================================
-- APEX — Exercices personnels proposés à l'admin (pour devenir classés)
-- À exécuter APRÈS core.sql et exercises.sql. Rejouable sans risque.
--
-- Base déjà en production : fichier purement ADDITIF (une nouvelle table et
-- deux fonctions réservées à l'admin). Tant qu'il n'est pas lancé, l'appli
-- propose d'envoyer la suggestion par e-mail à la place.
--
-- Fonctionnement :
--   • un utilisateur crée un exercice perso dans l'appli (clé « perso_… ») ;
--     il n'est jamais classé tant qu'il n'est pas validé ;
--   • l'appli envoie la fiche ici (statut « pending ») ;
--   • l'ADMIN la valide depuis Supabase > SQL Editor :
--
--       -- Voir les suggestions en attente
--       select id, name, muscle, payload, created_at from public.exercise_suggestions
--       where status = 'pending' order by created_at;
--
--       -- Valider : niveau Challenger en × poids de corps (ex. 1.2), ou en secondes si chronométré
--       select public.approve_exercise_suggestion('<id>', p_elite_ratio => 1.2);
--       select public.approve_exercise_suggestion('<id>', p_elite_seconds => 240);
--       -- (facultatif) corriger le nom, ajouter une note visible par l'utilisateur
--       select public.approve_exercise_suggestion('<id>', p_elite_ratio => 0.9, p_name => 'Hip thrust machine', p_note => 'Merci !');
--
--       -- Refuser (la note est affichée à l'utilisateur)
--       select public.reject_exercise_suggestion('<id>', 'Existe déjà : Hip thrust');
--
--   • validé = ajouté à la table exercises AVEC LA MÊME CLÉ : la version
--     officielle remplace l'exo perso dans l'appli et l'historique de
--     l'utilisateur compte pour ses rangs.
--
-- Sécurité : chacun ne voit et n'envoie que ses propres suggestions, toujours
-- « en attente » ; seul l'admin (SQL Editor / service_role) peut valider.
-- =====================================================================

begin;

create table if not exists public.exercise_suggestions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ex_key       text not null check (ex_key ~ '^perso_[a-z0-9]{6,24}$'),
  name         text not null check (char_length(btrim(name)) between 2 and 80),
  muscle       text not null references public.muscle_groups(key) on update cascade,
  payload      jsonb not null default '{}'::jsonb
               check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) <= 8000),
  status       text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note   text check (admin_note is null or char_length(admin_note) <= 500),
  created_at   timestamptz not null default now(),
  reviewed_at  timestamptz,
  unique (user_id, ex_key)
);
create index if not exists exercise_suggestions_status_idx on public.exercise_suggestions (status, created_at);

alter table public.exercise_suggestions enable row level security;

drop policy if exists "suggestions : lire les miennes" on public.exercise_suggestions;
create policy "suggestions : lire les miennes" on public.exercise_suggestions
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "suggestions : proposer" on public.exercise_suggestions;
create policy "suggestions : proposer" on public.exercise_suggestions
  for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending' and admin_note is null and reviewed_at is null);

-- Tant qu'elle est en attente, on peut la corriger (nouvel envoi) ou la retirer.
drop policy if exists "suggestions : corriger en attente" on public.exercise_suggestions;
create policy "suggestions : corriger en attente" on public.exercise_suggestions
  for update to authenticated
  using (user_id = auth.uid() and status = 'pending')
  with check (user_id = auth.uid() and status = 'pending' and admin_note is null and reviewed_at is null);

drop policy if exists "suggestions : retirer en attente" on public.exercise_suggestions;
create policy "suggestions : retirer en attente" on public.exercise_suggestions
  for delete to authenticated using (user_id = auth.uid() and status = 'pending');

revoke all on public.exercise_suggestions from anon;
grant select, insert, update, delete on public.exercise_suggestions to authenticated;

-- Anti-abus : 30 suggestions en attente maximum par compte.
create or replace function public.exercise_suggestions_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.exercise_suggestions where user_id = new.user_id and status = 'pending') >= 30 then
    raise exception 'Trop de suggestions en attente (30 max)';
  end if;
  return new;
end $$;
revoke all on function public.exercise_suggestions_limit() from public, anon, authenticated;
drop trigger if exists exercise_suggestions_limit on public.exercise_suggestions;
create trigger exercise_suggestions_limit before insert on public.exercise_suggestions
  for each row execute function public.exercise_suggestions_limit();

-- ------------------------- Réservé à l'admin -------------------------
create or replace function public.approve_exercise_suggestion(
  p_id uuid, p_elite_ratio real default null, p_elite_seconds int default null,
  p_name text default null, p_note text default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  s public.exercise_suggestions;
  is_time boolean;
  lt text;
  m jsonb;
begin
  select * into s from public.exercise_suggestions where id = p_id for update;
  if not found then raise exception 'Suggestion introuvable : %', p_id; end if;
  is_time := coalesce((s.payload->>'isTime')::boolean, false);
  if is_time and coalesce(p_elite_seconds, 0) <= 0 then raise exception 'Exercice chronométré : indique p_elite_seconds (> 0)'; end if;
  if not is_time and coalesce(p_elite_ratio, 0) <= 0 then raise exception 'Indique p_elite_ratio (> 0, en × poids de corps)'; end if;
  lt := s.payload->>'loadType';
  if lt not in ('libre', 'machine', 'poulie', 'pdc') then lt := null; end if;
  m := case when jsonb_typeof(s.payload->'muscles') = 'object' then s.payload->'muscles' else jsonb_build_object(s.muscle, 1) end;

  insert into public.exercises (key, muscle, name, icon, elite_ratio, bodyweight, per_hand, muscles, equipment, aliases, tips,
                                is_time, elite_seconds, load_type, sort_order, active)
  values (s.ex_key, s.muscle, coalesce(nullif(btrim(p_name), ''), s.name), '●',
          case when is_time then null else p_elite_ratio end, lt = 'pdc',
          coalesce((s.payload->>'perHand')::boolean, false), m, nullif(left(s.payload->>'equipment', 60), ''),
          array[lower(coalesce(nullif(btrim(p_name), ''), s.name))],
          coalesce(array(select left(t, 300) from jsonb_array_elements_text(case when jsonb_typeof(s.payload->'tips') = 'array' then s.payload->'tips' else '[]'::jsonb end) t limit 8), '{}'),
          is_time, case when is_time then p_elite_seconds else null end, lt, 5000, true)
  on conflict (key) do update set muscle = excluded.muscle, name = excluded.name, elite_ratio = excluded.elite_ratio,
    bodyweight = excluded.bodyweight, per_hand = excluded.per_hand, muscles = excluded.muscles, equipment = excluded.equipment,
    aliases = excluded.aliases, tips = excluded.tips, is_time = excluded.is_time, elite_seconds = excluded.elite_seconds,
    load_type = excluded.load_type, active = true, updated_at = now();

  update public.exercise_suggestions set status = 'approved', reviewed_at = now(), admin_note = p_note where id = p_id;
  return s.ex_key;
end $$;

create or replace function public.reject_exercise_suggestion(p_id uuid, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.exercise_suggestions set status = 'rejected', reviewed_at = now(), admin_note = p_note where id = p_id;
  if not found then raise exception 'Suggestion introuvable : %', p_id; end if;
end $$;

-- Personne côté appli (anon / authenticated) ne peut valider ou refuser.
revoke all on function public.approve_exercise_suggestion(uuid, real, int, text, text) from public, anon, authenticated;
revoke all on function public.reject_exercise_suggestion(uuid, text) from public, anon, authenticated;

commit;
