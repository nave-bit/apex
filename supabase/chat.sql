-- =====================================================================
-- APEX — Chat entre amis
-- À exécuter UNE FOIS dans Supabase : SQL Editor → New query → coller → Run.
-- Rejouable sans risque.
--
-- Règles (appliquées par la base, pas seulement par l'appli) :
--   • on ne peut écrire qu'à un ami ACCEPTÉ (table friendships) ;
--   • chacun ne lit que ses propres conversations ;
--   • 1 à 1000 caractères par message, 20 messages / minute au maximum ;
--   • on peut supprimer ses propres messages ; le destinataire peut seulement
--     marquer un message comme lu ;
--   • supprimer son compte supprime ses messages (clé étrangère « on delete cascade »).
-- =====================================================================

create table if not exists public.messages (
  id         bigint generated always as identity primary key,
  sender     uuid not null references auth.users(id) on delete cascade,
  receiver   uuid not null references auth.users(id) on delete cascade,
  body       text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  read_at    timestamptz,
  check (sender <> receiver)
);
create index if not exists messages_pair_idx   on public.messages (sender, receiver, created_at desc);
create index if not exists messages_unread_idx on public.messages (receiver, read_at) where read_at is null;

-- Deux comptes sont-ils amis (demande acceptée) ?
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

-- Avant chaque envoi : date imposée par le serveur, non lu, anti-spam.
create or replace function public.messages_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  new.read_at := null;
  new.body := btrim(new.body);
  if (select count(*) from public.messages
      where sender = new.sender and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Trop de messages en peu de temps, patiente une minute.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists messages_before_insert on public.messages;
create trigger messages_before_insert before insert on public.messages
  for each row execute function public.messages_before_insert();

-- Sécurité ligne par ligne
alter table public.messages enable row level security;

drop policy if exists "lire mes messages" on public.messages;
create policy "lire mes messages" on public.messages for select to authenticated
  using (auth.uid() = sender or auth.uid() = receiver);

drop policy if exists "écrire à un ami" on public.messages;
create policy "écrire à un ami" on public.messages for insert to authenticated
  with check (sender = auth.uid() and public.are_friends(sender, receiver));

drop policy if exists "marquer comme lu" on public.messages;
create policy "marquer comme lu" on public.messages for update to authenticated
  using (receiver = auth.uid()) with check (receiver = auth.uid());

drop policy if exists "supprimer mes messages" on public.messages;
create policy "supprimer mes messages" on public.messages for delete to authenticated
  using (sender = auth.uid());

revoke all on public.messages from anon, authenticated;
grant select, insert, delete on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;  -- le destinataire ne peut changer QUE « lu »

-- Liste des conversations : dernier message et nombre de non-lus par ami
create or replace function public.chat_threads()
returns table (other_id uuid, pseudo text, last_body text, last_at timestamptz, last_from_me boolean, unread int)
language sql stable security definer set search_path = public as $$
  with mine as (
    select m.*, case when m.sender = auth.uid() then m.receiver else m.sender end as other
    from public.messages m
    where auth.uid() is not null and (m.sender = auth.uid() or m.receiver = auth.uid())
  ),
  last_msg as (
    select distinct on (other) other, body, created_at, (sender = auth.uid()) as from_me
    from mine order by other, created_at desc
  )
  select l.other, p.pseudo, left(l.body, 140), l.created_at, l.from_me,
         (select count(*) from mine u where u.other = l.other and u.receiver = auth.uid() and u.read_at is null)::int
  from last_msg l left join public.profiles p on p.id = l.other
  order by l.created_at desc
$$;
revoke all on function public.chat_threads() from public, anon;
grant execute on function public.chat_threads() to authenticated;

-- Temps réel : les nouveaux messages arrivent sans recharger (la sécurité ci-dessus s'applique aussi)
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
exception when undefined_object then
  raise notice 'Publication supabase_realtime absente : le chat fonctionnera par actualisation automatique.';
end $$;
