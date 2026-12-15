-- =====================================================================
-- Tests de sécurité (Row Level Security) — À NE PAS lancer sur la base de production.
-- Lancés automatiquement par la CI (.github/workflows/ci.yml) sur un Postgres jetable :
--   psql -f supabase/tests/supabase-stub.sql, puis les 8 fichiers SQL, puis ce fichier.
-- Chaque vérification qui échoue arrête le script avec un message explicite.
-- =====================================================================
\set ON_ERROR_STOP 1
\pset tuples_only on
\pset format unaligned
set client_min_messages = notice;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test'),
  ('00000000-0000-0000-0000-00000000000d', 'd@test');

-- Exécute une requête et vérifie qu'elle est REFUSÉE (erreur), sans arrêter le script.
create or replace function pg_temp.must_fail(sql text, what text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then raise notice 'ok — refusé : %', what; return; end;
  raise exception 'ÉCHEC : aurait dû être refusé — %', what;
end $$;
grant execute on function pg_temp.must_fail(text, text) to authenticated, anon;
create or replace function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'ÉCHEC : %', what; end if;
  raise notice 'ok — %', what;
end $$;
grant execute on function pg_temp.check(boolean, text) to authenticated, anon;

-- ---------- Compte A ----------
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.apex_data (user_id, data) values (auth.uid(), '{"apex_profile":{"x":1}}');
select pg_temp.must_fail($q$insert into public.apex_data (user_id, data) values ('00000000-0000-0000-0000-00000000000b', '{}')$q$, 'écrire les données d''un autre compte');
insert into public.profiles (id, pseudo, share, stats) values (auth.uid(), 'alice', true, '{"level":5}');
select pg_temp.must_fail($q$insert into public.profiles (id, pseudo) values ('00000000-0000-0000-0000-00000000000b', 'pirate')$q$, 'créer le profil d''un autre');
select pg_temp.must_fail($q$update public.profiles set pseudo = 'a b' where id = auth.uid()$q$, 'pseudo avec espace (pseudo_format)');

-- ---------- Comptes B, C, D ----------
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
insert into public.profiles (id, pseudo, share, stats) values (auth.uid(), 'bob', false, '{"level":9}');
update public.profiles set avatar = 'data:image/jpeg;base64,Qk9C' where id = auth.uid();
select pg_temp.must_fail($q$update public.profiles set avatar = 'data:image/svg+xml;base64,PHN2Zz4=' where id = auth.uid()$q$, 'photo SVG (peut contenir du script)');
select pg_temp.must_fail($q$update public.profiles set avatar = 'javascript:alert(1)' where id = auth.uid()$q$, 'photo qui n''est pas une image');
select pg_temp.must_fail(format($q$update public.profiles set avatar = 'data:image/jpeg;base64,%s' where id = auth.uid()$q$, repeat('A', 40000)), 'photo trop lourde (> 40 000 caractères)');
select pg_temp.check((select count(*) from public.apex_data) = 0, 'B ne voit pas les données de A');
select pg_temp.check((select count(*) from public.profiles) = 1, 'B ne voit que son propre profil');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
insert into public.profiles (id, pseudo, share, stats) values (auth.uid(), 'carol', true, '{"level":3}');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select pg_temp.must_fail($q$insert into public.profiles (id, pseudo) values (auth.uid(), 'ALICE')$q$, 'pseudo déjà pris (majuscules ignorées)');
insert into public.profiles (id, pseudo) values (auth.uid(), 'dave');

-- ---------- Recherche ----------
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check((select array_agg(pseudo) from public.search_profiles('al')) = array['alice'], 'recherche « al » → alice');
select pg_temp.check((select count(*) from public.search_profiles('a')) = 0, 'recherche d''1 lettre → rien');
select pg_temp.check((select count(*) from public.search_profiles('bo')) = 0, 'la recherche ne renvoie pas soi-même');
select pg_temp.check((select count(*) from public.search_profiles('%')) = 0, 'le joker % n''est pas interprété');
reset role;
set role anon; set request.jwt.claim.sub = '';
select pg_temp.must_fail($q$select * from public.search_profiles('al')$q$, 'recherche sans être connecté');
select pg_temp.must_fail($q$select * from public.friend_avatars()$q$, 'photos des amis sans être connecté');
select pg_temp.check((select count(*) from public.apex_data) = 0 and (select count(*) from public.profiles) = 0, 'un visiteur anonyme ne voit aucune donnée');

-- ---------- Amis ----------
reset role; set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.friendships (requester, addressee) values (auth.uid(), '00000000-0000-0000-0000-00000000000b');
select pg_temp.must_fail($q$insert into public.friendships (requester, addressee, status) values (auth.uid(), '00000000-0000-0000-0000-00000000000c', 'accepted')$q$, 'créer une amitié déjà acceptée');
select pg_temp.must_fail($q$insert into public.friendships (requester, addressee) values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d')$q$, 'demande au nom d''un autre');
update public.friendships set status = 'accepted';
select pg_temp.check((select status from public.friendships limit 1) = 'pending', 'A ne peut pas accepter sa propre demande');
select pg_temp.check((select stats from public.friends_overview() limit 1) is null, 'pas de stats tant que la demande est en attente');
select pg_temp.check((select count(*) from public.friend_avatars()) = 0, 'pas de photo tant que la demande est en attente');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.must_fail($q$insert into public.friendships (requester, addressee) values (auth.uid(), '00000000-0000-0000-0000-00000000000a')$q$, 'doublon de demande dans l''autre sens');
select pg_temp.must_fail($q$update public.friendships set requester = '00000000-0000-0000-0000-00000000000c'$q$, 'changer l''auteur d''une demande');
update public.friendships set status = 'accepted';
select pg_temp.check((select count(*) from public.friendships where status = 'accepted') = 1, 'B accepte la demande de A');
select pg_temp.check((select incoming and stats->>'level' = '5' and pseudo = 'alice' from public.friends_overview()), 'B voit les stats partagées de A');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.check((select not incoming and stats is null and pseudo = 'bob' from public.friends_overview()), 'A ne voit pas les stats de B (non partagées)');
select pg_temp.check((select avatar = 'data:image/jpeg;base64,Qk9C' from public.friend_avatars() where user_id = '00000000-0000-0000-0000-00000000000b'), 'A (ami accepté) voit la photo de B');
update public.profiles set avatar = null where id = '00000000-0000-0000-0000-00000000000b';
reset role;
select pg_temp.check((select avatar from public.profiles where pseudo = 'bob') is not null, 'A ne peut pas effacer la photo de B');
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select pg_temp.check((select count(*) from public.friendships) = 0 and (select count(*) from public.friends_overview()) = 0, 'C ne voit pas l''amitié A-B');
select pg_temp.check((select count(*) from public.friend_avatars()) = 0, 'C (pas ami) ne voit aucune photo');

-- ---------- Défis ----------
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.challenges (owner, title, metric, start_at, end_at) values (auth.uid(), 'Volume de juin', 'volume', '2026-06-01', '2026-06-30');
select pg_temp.must_fail($q$insert into public.challenges (owner, title, metric, start_at, end_at) values (auth.uid(), 'x', 'e1rm', '2026-06-01', '2026-06-30')$q$, 'défi 1RM sans exercice');
select pg_temp.must_fail($q$insert into public.challenges (owner, title, metric, start_at, end_at) values (auth.uid(), 'x', 'volume', '2026-06-30', '2026-06-01')$q$, 'défi qui finit avant de commencer');
insert into public.challenge_members (challenge_id, user_id, status) select id, auth.uid(), 'joined' from public.challenges;
insert into public.challenge_members (challenge_id, user_id, status) select id, '00000000-0000-0000-0000-00000000000b', 'invited' from public.challenges;
select pg_temp.must_fail($q$insert into public.challenge_members (challenge_id, user_id, status) select id, '00000000-0000-0000-0000-00000000000c', 'invited' from public.challenges$q$, 'inviter quelqu''un qui n''est pas ami');
select pg_temp.must_fail($q$insert into public.challenge_members (challenge_id, user_id, status) select id, '00000000-0000-0000-0000-00000000000b', 'joined' from public.challenges$q$, 'inscrire un ami sans son accord');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
insert into public.challenges (owner, title, metric, start_at, end_at) values (auth.uid(), 'Défi privé de C', 'sets', '2026-06-01', '2026-06-30');
insert into public.challenge_members (challenge_id, user_id, status) select id, auth.uid(), 'joined' from public.challenges where owner = auth.uid();
select pg_temp.check((select count(*) from public.challenges) = 1, 'C ne voit que son propre défi');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.check((select count(*) from public.challenges) = 1, 'A ne voit pas le défi de C');
select pg_temp.check((select array_agg(pseudo order by pseudo) from public.challenge_people(1)) = array['alice', 'bob'], 'A (créateur) ne voit que les participants de SON défi, pas ceux de C');
select pg_temp.check((select count(*) from public.challenge_people((select id from public.challenges where title = 'Défi privé de C' limit 1))) = 0
  and (select count(*) from public.challenge_people(2)) = 0, 'A ne peut pas lister les participants du défi de C');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check((select count(*) from public.challenges) = 1, 'B (invité) voit le défi');
select pg_temp.must_fail($q$update public.challenge_members set challenge_id = 2 where user_id = auth.uid()$q$, 'déplacer son inscription vers un autre défi');
update public.challenge_members set status = 'joined' where user_id = auth.uid();
select pg_temp.check((select count(*) from public.challenge_people(1) where status = 'joined') = 2, 'B a rejoint : 2 participants');
select pg_temp.check((select stats->>'level' = '9' from public.challenge_people(1) where pseudo = 'bob'), 'B voit ses propres stats dans le défi');
select pg_temp.check((select stats->>'level' = '5' from public.challenge_people(1) where pseudo = 'alice'), 'B voit les stats partagées de A dans le défi');
delete from public.challenges;
select pg_temp.check((select count(*) from public.challenges) = 1, 'B ne peut pas supprimer le défi de A');
update public.challenge_members set status = 'joined' where user_id = '00000000-0000-0000-0000-00000000000a';
delete from public.challenge_members where user_id = '00000000-0000-0000-0000-00000000000a';
reset role;
select pg_temp.check((select count(*) from public.challenge_members where challenge_id = 1) = 2, 'B ne peut ni modifier ni retirer l''inscription de A');

-- ---------- Chat ----------
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.messages (sender, receiver, body) values (auth.uid(), '00000000-0000-0000-0000-00000000000b', 'Salut Bob');
select pg_temp.must_fail($q$insert into public.messages (sender, receiver, body) values (auth.uid(), '00000000-0000-0000-0000-00000000000c', 'Salut')$q$, 'écrire à quelqu''un qui n''est pas ami');
select pg_temp.check((select count(*) from public.chat_threads()) = 1, 'A voit sa conversation avec B');
select pg_temp.check((select stats is null from public.challenge_people(1) where pseudo = 'bob'), 'A ne voit pas les stats non partagées de B dans le défi');

-- ---------- Exercices proposés à l'admin ----------
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.exercise_suggestions (ex_key, name, muscle, payload) values ('perso_abc123', 'Hip thrust machine', 'fessiers', '{"loadType":"machine","muscles":{"fessiers":0.7,"ischios":0.3},"tips":["Serrer les fessiers en haut"]}');
select pg_temp.check((select user_id = auth.uid() from public.exercise_suggestions where ex_key = 'perso_abc123'), 'suggestion enregistrée au nom de A');
select pg_temp.must_fail($q$insert into public.exercise_suggestions (ex_key, name, muscle, status) values ('perso_abc999', 'Triche', 'pecs', 'approved')$q$, 'envoyer une suggestion déjà « validée »');
select pg_temp.must_fail($q$insert into public.exercise_suggestions (user_id, ex_key, name, muscle) values ('00000000-0000-0000-0000-00000000000b', 'perso_abc998', 'Pirate', 'pecs')$q$, 'proposer au nom d''un autre');
select pg_temp.must_fail($q$insert into public.exercise_suggestions (ex_key, name, muscle) values ('fr_dc', 'Clé officielle', 'pecs')$q$, 'utiliser une clé d''exercice officiel');
select pg_temp.must_fail($q$update public.exercise_suggestions set status = 'approved' where ex_key = 'perso_abc123'$q$, 'valider sa propre suggestion');
update public.exercise_suggestions set name = 'Hip thrust (machine)' where ex_key = 'perso_abc123';
select pg_temp.check((select status = 'pending' and name = 'Hip thrust (machine)' from public.exercise_suggestions where ex_key = 'perso_abc123'), 'A peut corriger sa suggestion en attente');
select pg_temp.must_fail($q$select public.approve_exercise_suggestion((select id from public.exercise_suggestions limit 1), 1.0)$q$, 'valider depuis l''appli (réservé à l''admin)');
select pg_temp.must_fail($q$select public.reject_exercise_suggestion((select id from public.exercise_suggestions limit 1), 'non')$q$, 'refuser depuis l''appli (réservé à l''admin)');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check((select count(*) from public.exercise_suggestions) = 0, 'B ne voit pas les suggestions de A');
reset role;
select public.approve_exercise_suggestion((select id from public.exercise_suggestions where ex_key = 'perso_abc123'), p_elite_ratio => 1.5, p_note => 'Merci');
select pg_temp.check((select elite_ratio = 1.5 and load_type = 'machine' and muscles->>'ischios' = '0.3' and active from public.exercises where key = 'perso_abc123'), 'l''admin valide : exercice officiel créé avec la même clé');
select pg_temp.check((select status = 'approved' and admin_note = 'Merci' from public.exercise_suggestions where ex_key = 'perso_abc123'), 'suggestion marquée validée');
set role anon;
select pg_temp.check((select count(*) from public.exercises where key = 'perso_abc123') = 1, 'l''exercice validé est visible par tous');
reset role;
delete from public.exercises where key = 'perso_abc123';
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';

-- ---------- Suppression de compte (RGPD) ----------
select public.delete_my_account();
reset role;
select pg_temp.check(not exists (select 1 from auth.users where email = 'a@test'), 'compte A supprimé');
select pg_temp.check((select count(*) from public.friendships) = 0 and (select count(*) from public.messages) = 0
  and (select count(*) from public.challenges where title = 'Volume de juin') = 0 and (select count(*) from public.apex_data) = 0
  and (select count(*) from public.exercise_suggestions) = 0, 'données de A effacées partout');

\echo '✅ Tous les tests de sécurité SQL sont passés.'
