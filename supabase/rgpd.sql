-- APEX — RGPD : suppression du compte par l'utilisateur lui-même (droit à l'effacement).
-- À exécuter UNE FOIS dans Supabase : Dashboard → SQL Editor → New query → coller → Run.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  delete from public.challenge_members where user_id = uid;
  delete from public.challenge_members where challenge_id in (select id from public.challenges where owner = uid);
  delete from public.challenges        where owner = uid;
  delete from public.friendships       where requester = uid or addressee = uid;
  delete from public.profiles          where id = uid;
  delete from public.apex_data         where user_id = uid;
  delete from auth.users               where id = uid;  -- supprime aussi l'e-mail et la session
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Stats privées par défaut pour les NOUVEAUX profils (l'appli envoie déjà share=false par défaut).
alter table public.profiles alter column share set default false;
