# Sécurité — APEX

## Ce qui est protégé dans le code

| Risque | Protection |
|---|---|
| CDN compromis (vol de mots de passe / sessions) | `@supabase/supabase-js` est installé via npm, version figée, et embarqué dans le build (plus d'import depuis jsdelivr). |
| XSS / exfiltration de données | CSP stricte ajoutée au build (`vite.config.js`) : scripts uniquement du site, connexions limitées à Supabase + noembed, iframes limitées à youtube-nocookie. |
| Clickjacking | `frame-ancestors 'none'` + `X-Frame-Options: DENY` (`public/_headers`, `vercel.json`). |
| Injection CSS via le fond d'écran | Seules les images `data:image/...;base64` sont acceptées (import, synchro, stockage local). |
| Iframe / lien YouTube détourné | Les ID vidéo sont validés (11 caractères `[A-Za-z0-9_-]`) partout où ils sont utilisés. |
| Fichiers importés piégés (sauvegarde, séance partagée, CSV Hevy) | Taille max 25 Mo, clés `__proto__`/`constructor` supprimées, profondeur et tailles bornées, types vérifiés. |
| Stats d'un « ami » malveillant faisant planter l'appli | Les stats publiques des autres comptes sont réduites à des nombres bornés. |
| Injection de formules dans l'export CSV (Excel) | Les cellules commençant par `= + - @` sont neutralisées. |
| Remplacement du client Supabase par un script tiers | `window.__APEX_FAKE_SB__` / `__APEX_SOCIAL__` ne marchent qu'en dev ou avec `VITE_ENABLE_TEST_HOOKS=1`. |
| Service worker | Messages acceptés uniquement depuis l'origine du site, durée et texte bornés, plus de mise en cache de réponses opaques. |
| Dépendances vulnérables | Vite 6, `npm audit` : 0 vulnérabilité. |

## À faire côté Supabase (indispensable)

La clé publique Supabase est **visible par tout le monde** dans le navigateur : c'est normal, mais la
seule vraie barrière est alors la **Row Level Security (RLS)**. Sans elle, n'importe qui peut lire ou
modifier les données de tous les utilisateurs avec cette clé.

1. **Activer RLS sur toutes les tables** : `apex_data`, `profiles`, `friendships`, `challenges`, `challenge_members`.
2. **Vérifier les règles** (exemples à adapter à ton schéma) :

```sql
alter table apex_data enable row level security;
create policy "own data" on apex_data for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table profiles enable row level security;
create policy "own profile write" on profiles for all
  using (auth.uid() = id) with check (auth.uid() = id);
-- lecture des autres profils : de préférence uniquement via les fonctions RPC (search_profiles, friends_overview)

alter table friendships enable row level security;
create policy "create own request" on friendships for insert
  with check (auth.uid() = requester);
create policy "addressee accepts" on friendships for update
  using (auth.uid() = addressee) with check (auth.uid() = addressee and status = 'accepted');
create policy "either side deletes" on friendships for delete
  using (auth.uid() in (requester, addressee));

alter table challenges enable row level security;
create policy "owner manages" on challenges for all
  using (auth.uid() = owner) with check (auth.uid() = owner);

alter table challenge_members enable row level security;
create policy "self join/leave" on challenge_members for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "self leave" on challenge_members for delete using (auth.uid() = user_id);
-- insert : soi-même, ou le propriétaire du défi qui invite un AMI accepté
```

3. **Fonctions RPC** (`search_profiles`, `friends_overview`, `challenge_people`) : si elles sont en
   `security definer`, elles doivent filtrer sur `auth.uid()` et ne renvoyer que pseudo + stats
   (jamais l'e-mail ni `apex_data`). Ajouter `set search_path = public`.
4. **Contraintes** : limiter la taille de `profiles.stats` et `apex_data.data`
   (ex. `check (pg_column_size(data) < 5000000)`), et le format du pseudo.
5. **Auth** (Dashboard → Authentication) :
   - mot de passe 8 caractères minimum + « Leaked password protection » ;
   - confirmation d'e-mail activée ;
   - « Redirect URLs » limitées au domaine de production ;
   - CAPTCHA (hCaptcha / Turnstile) sur l'inscription si des faux comptes apparaissent.
6. Ne **jamais** mettre la clé `service_role` dans une variable `VITE_` : tout ce qui commence par
   `VITE_` est publié dans le JavaScript.

## Variables d'environnement

Copier `.env.example` en `.env` (ignoré par git). Si l'URL Supabase change, rebuild : elle est
inscrite dans la CSP au moment du build.
