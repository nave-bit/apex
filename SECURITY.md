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
| Dépendances vulnérables | Vite 6, `npm audit` : 0 vulnérabilité. Vérifié à chaque push par la CI, mises à jour proposées chaque semaine par Dependabot. |

## Côté Supabase : Row Level Security

La clé publique Supabase est **visible par tout le monde** dans le navigateur. C'est normal, mais la
seule vraie barrière est alors la **Row Level Security (RLS)**. Sans elle, n'importe qui pourrait lire ou
modifier les données de tous les utilisateurs avec cette clé.

Les règles sont maintenant **dans le dépôt** et **testées automatiquement** :

| Fichier | Contenu |
|---|---|
| `supabase/core.sql` | Tables `apex_data`, `profiles`, `friendships`, `challenges`, `challenge_members` : RLS activée, règles, contraintes de taille et de format, fonctions `search_profiles`, `friends_overview`, `challenge_people` |
| `supabase/chat.sql`, `chat-images.sql` | Messages : uniquement entre amis acceptés, anti-spam, taille des photos limitée |
| `supabase/avatars.sql` | Miniature de la photo de profil (96 px, image base64 ≤ 40 000 caractères, SVG refusé), lisible uniquement par les amis acceptés via `friend_avatars()` |
| `supabase/rgpd.sql` | `delete_my_account` : suppression complète du compte |
| `supabase/tests/rls.test.sql` | 50 vérifications sur une base jetable (CI GitHub) : lecture et écriture des données d'un autre compte, faux pseudo, auto-acceptation d'amitié, invitation d'un non-ami à un défi, fuite des participants d'un autre défi, chat avec un non-ami, suppression du compte… |

Principes appliqués :

1. **RLS sur toutes les tables**, règles limitées au rôle `authenticated` et filtrées sur `auth.uid()`.
2. **Les profils des autres** ne sont lisibles que via les fonctions RPC `security definer`, qui
   renvoient uniquement le pseudo et les stats que la personne a choisi de partager (jamais
   l'e-mail ni `apex_data`). Toutes ont `set search_path = public`, et leur exécution est retirée au rôle `anon`.
3. **Colonnes figées** : dans `friendships` et `challenge_members`, seule la colonne `status` est
   modifiable (droits par colonne). On ne peut donc pas changer qui a invité qui.
4. **Contraintes** : `apex_data.data` < 5 Mo, `profiles.stats` < 1 Mo, pseudo de 3 à 20 caractères
   (`[A-Za-z0-9_.-]`), unique sans tenir compte des majuscules.

### Base déjà en production

Lancer `core.sql` sur la base existante ajoute les règles et contraintes manquantes sans toucher
aux données. Les contraintes sont ajoutées en `not valid`, donc les anciennes lignes ne sont pas
revérifiées. Ensuite :

- dans Dashboard → Authentication → Policies, **supprimer les anciennes règles** qui ne viennent pas
  de ces fichiers : les règles Postgres s'additionnent, et une ancienne règle trop large resterait active ;
- vérifier que la RLS est bien **activée** sur chaque table (pastille « RLS enabled »).

## Réglages Supabase à faire dans le Dashboard

- **Authentication → Providers → Email** : confirmation d'e-mail activée, mot de passe de 8 caractères minimum, « Leaked password protection » activée.
- **Authentication → URL Configuration** : « Redirect URLs » limitées au domaine de production.
- **CAPTCHA** (hCaptcha / Turnstile) sur l'inscription si des faux comptes apparaissent.
- Ne **jamais** mettre la clé `service_role` dans une variable `VITE_` : tout ce qui commence par
  `VITE_` est publié dans le JavaScript.

## Variables d'environnement

Copier `.env.example` en `.env` (ignoré par git) et remplir `VITE_SUPABASE_URL` et
`VITE_SUPABASE_PUBLISHABLE_KEY`. Si l'URL Supabase change, rebuild : elle est inscrite dans la CSP
au moment du build.

## Signaler une faille

Merci de ne pas ouvrir d'issue publique : utilisez « Report a vulnerability » dans l'onglet
**Security** du dépôt GitHub (signalement privé).
