-- =====================================================================
-- APEX — Photos dans le chat (à lancer APRÈS supabase/chat.sql)
-- Supabase : SQL Editor → New query → coller → Run. Rejouable sans risque.
--
--   • la photo est compressée par l'appli (JPEG ~1280 px) et rangée dans le message
--     lui-même : mêmes règles que le texte (seuls l'expéditeur et le destinataire
--     la voient, supprimée avec le message ou le compte) ;
--   • 400 Ko maximum par photo, 40 photos par jour et par personne ;
--   • un message peut être une photo seule, du texte seul, ou les deux.
-- =====================================================================

alter table public.messages add column if not exists image text;
alter table public.messages alter column body set default '';
alter table public.messages add column if not exists has_image boolean generated always as (image is not null) stored;

-- Ancienne règle « 1 à 1000 caractères » → texte OU photo obligatoire
alter table public.messages drop constraint if exists messages_body_check;
alter table public.messages drop constraint if exists messages_content_check;
alter table public.messages add constraint messages_content_check check (
  char_length(body) <= 1000 and (char_length(btrim(body)) >= 1 or image is not null)
);
alter table public.messages drop constraint if exists messages_image_check;
alter table public.messages add constraint messages_image_check check (
  image is null or (
    char_length(image) <= 560000   -- ≈ 400 Ko une fois décodée
    and image ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$'
  )
);

-- Anti-spam : 20 messages / minute, 40 photos / jour
create or replace function public.messages_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  new.read_at := null;
  new.body := btrim(coalesce(new.body, ''));
  if (select count(*) from public.messages
      where sender = new.sender and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Trop de messages en peu de temps, patiente une minute.' using errcode = 'P0001';
  end if;
  if new.image is not null and (select count(*) from public.messages
      where sender = new.sender and image is not null and created_at > now() - interval '1 day') >= 40 then
    raise exception 'Limite de 40 photos par jour atteinte.' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- Liste des conversations : « 📷 Photo » quand le dernier message est une photo sans texte
create or replace function public.chat_threads()
returns table (other_id uuid, pseudo text, last_body text, last_at timestamptz, last_from_me boolean, unread int)
language sql stable security definer set search_path = public as $$
  with mine as (
    select m.id, m.sender, m.receiver, m.body, m.created_at, m.read_at, m.has_image,
           case when m.sender = auth.uid() then m.receiver else m.sender end as other
    from public.messages m
    where auth.uid() is not null and (m.sender = auth.uid() or m.receiver = auth.uid())
  ),
  last_msg as (
    select distinct on (other) other, body, has_image, created_at, (sender = auth.uid()) as from_me
    from mine order by other, created_at desc
  )
  select l.other, p.pseudo,
         case when l.body = '' and l.has_image then '📷 Photo'
              when l.has_image then '📷 ' || left(l.body, 138)
              else left(l.body, 140) end,
         l.created_at, l.from_me,
         (select count(*) from mine u where u.other = l.other and u.receiver = auth.uid() and u.read_at is null)::int
  from last_msg l left join public.profiles p on p.id = l.other
  order by l.created_at desc
$$;
revoke all on function public.chat_threads() from public, anon;
grant execute on function public.chat_threads() to authenticated;
