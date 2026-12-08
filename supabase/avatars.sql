-- =====================================================================
-- APEX — Photo de profil visible par les amis (chat, liste des conversations)
-- À exécuter APRÈS core.sql (et chat.sql). Rejouable sans risque.
--
-- Base déjà en production : ce fichier est purement ADDITIF. Il ajoute une colonne
-- « avatar » à profiles et une nouvelle fonction friend_avatars(), sans modifier aucune
-- fonction ni règle existante. On peut donc le lancer seul.
--
-- Confidentialité :
--   • l'appli publie une MINIATURE (96 × 96 px, JPEG ≈ 5 Ko), jamais la photo d'origine ;
--   • elle n'est lisible que par les amis ACCEPTÉS, via friend_avatars() ;
--   • elle disparaît si on retire sa photo, et avec le compte (delete_my_account).
-- =====================================================================

begin;

alter table public.profiles add column if not exists avatar text;
-- Seulement une image JPEG/WebP/PNG en base64, 40 000 caractères max (≈ 30 Ko).
alter table public.profiles drop constraint if exists profiles_avatar_format;
alter table public.profiles add constraint profiles_avatar_format check (
  avatar is null or (char_length(avatar) <= 40000 and avatar ~ '^data:image/(jpeg|webp|png);base64,[A-Za-z0-9+/]+={0,2}$')
) not valid;

-- Photos de mes amis acceptés (et d'eux seuls).
create or replace function public.friend_avatars()
returns table (user_id uuid, avatar text)
language sql stable security definer set search_path = public as $$
  select p.id, p.avatar
  from public.friendships f
  join public.profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  where auth.uid() is not null
    and auth.uid() in (f.requester, f.addressee)
    and f.status = 'accepted'
    and p.avatar is not null
$$;
revoke all on function public.friend_avatars() from public, anon;
grant execute on function public.friend_avatars() to authenticated;

commit;
