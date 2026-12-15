# APEX — suivi de musculation et rangs par muscle

APEX est une application web installable (PWA) de suivi de musculation. Elle mesure ton niveau
exercice par exercice et muscle par muscle, et te classe de **Bronze** à **Challenger**.

- **Séances** : création de séances, séances préconstruites, import depuis une vidéo YouTube,
  saisie en direct avec minuteur de repos et notifications, séries d'échauffement et dégressives,
  progression automatique des charges.
- **Rangs** : un niveau par exercice (selon ton record et ton poids de corps), un rang par muscle
  et un rang global. Voir [docs/RANGS.md](docs/RANGS.md).
- **Progression** : XP et niveau, statistiques, calendrier, mensurations, objectifs, bilans,
  détection des stagnations et des saisies anormales.
- **Cardio, callisthénie, nutrition** (calories et macros selon l'objectif).
- **Social** (avec un compte) : amis, classements, défis, chat avec photos et photos de profil.
- **Import / export** : sauvegarde complète, séances partagées, import CSV depuis Hevy.
- **Hors-ligne** : l'appli s'ouvre et fonctionne sans réseau, à la salle.
- **Vie privée** : sans compte, tout reste sur l'appareil ; avec un compte, consentement RGPD,
  stats privées par défaut et suppression du compte depuis l'appli.

Technique : React 18 + Vite 6, Supabase (comptes, synchro, social), déployé sur Vercel.

---

## Démarrer en local

Prérequis : **Node.js 22.12 ou plus récent** (`node -v`). Avec nvm : `nvm use`.

```bash
npm ci            # installe les dépendances (versions exactes de package-lock.json)
cp .env.example .env   # puis remplir les 2 variables Supabase (facultatif)
npm run dev       # http://localhost:5173
```

Sans fichier `.env`, l'appli fonctionne en **mode local** (pas de compte, pas de synchro, pas d'amis).

### Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement avec rechargement à chaud |
| `npm run build` | Build de production dans `dist/` |
| `npm run preview` | Sert le build de production en local (pour tester le mode hors-ligne) |
| `npm test` | Tests automatisés (Vitest) |
| `npm run test:watch` | Tests relancés à chaque modification |
| `npm run lint` | Vérifie le code (ESLint) : variables non définies, imports inutiles… |
| `npm run format` | Met en forme le code (Prettier) |
| `npm run check` | Lint + tests + build : à lancer avant chaque commit |
| `node scripts/bareme.mjs` | Affiche le tableau des conditions du rang global |

---

## Variables d'environnement

| Variable | Rôle |
|---|---|
| `VITE_SUPABASE_URL` | URL du projet Supabase (Project Settings → API) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Clé **publique** (publishable / anon). Jamais la clé `service_role`. |
| `VITE_ENABLE_TEST_HOOKS` | Réservé aux tests automatisés, à laisser vide en production |

Tout ce qui commence par `VITE_` est inclus dans le JavaScript publié. L'URL Supabase est aussi
inscrite dans la politique de sécurité (CSP) au moment du build : **rebuild** si elle change.

---

## Base de données Supabase

Les fichiers sont dans [`supabase/`](supabase). Pour une base **neuve**, exécuter dans
Supabase → SQL Editor → New query, **dans cet ordre** :

1. `core.sql` : synchro (`apex_data`), profils publics, amis, défis, avec leurs règles RLS et les fonctions `search_profiles`, `friends_overview` et `challenge_people`
2. `exercises.sql` : catalogue d'exercices et groupes musculaires
3. `chat.sql` : messages entre amis
4. `chat-images.sql` : photos dans le chat
5. `ranks.sql` : rangs
6. `avatars.sql` : photo de profil visible par les amis (chat)
7. `exercise-suggestions.sql` : exercices perso proposés à l'admin pour devenir classés
8. `rgpd.sql` : suppression du compte par l'utilisateur

Tous les fichiers sont rejouables. Pour une base **déjà en production**, lire d'abord l'en-tête de

### Valider un exercice proposé (admin)

Les utilisateurs peuvent créer leurs propres exercices. Ils ne sont **jamais classés** tant que l'admin ne
les a pas validés. Les propositions arrivent dans la table `exercise_suggestions` (ou par e-mail pour les
utilisateurs sans compte). Dans Supabase → SQL Editor :

```sql
-- Propositions en attente
select id, name, muscle, payload, created_at from public.exercise_suggestions where status = 'pending';

-- Valider : niveau Challenger en × poids de corps (ou p_elite_seconds => 240 si chronométré)
select public.approve_exercise_suggestion('<id>', p_elite_ratio => 1.2);

-- Refuser (la note est montrée à l'utilisateur)
select public.reject_exercise_suggestion('<id>', 'Existe déjà : Hip thrust');
```

Validé, l'exercice est ajouté à `exercises` avec la même clé : il devient officiel pour tout le monde et
l'historique de son créateur compte pour ses rangs.
`core.sql`.

**Sécurité** : la clé publique est visible par tous. La seule vraie protection est la **Row Level
Security**, testée automatiquement par `supabase/tests/rls.test.sql` (50 vérifications : un compte ne
peut ni lire ni modifier les données d'un autre, etc.). Voir [SECURITY.md](SECURITY.md).

Réglages à faire dans le Dashboard (Authentication) : confirmation d'e-mail, mot de passe de 8 caractères minimum avec la protection
contre les mots de passe divulgués, et « Redirect URLs » limitées au domaine de production.

---

## Déploiement (Vercel)

1. Importer le dépôt dans Vercel (framework détecté : Vite).
2. Ajouter `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` dans Settings → Environment Variables.
3. Chaque push sur `main` est déployé automatiquement.

Les en-têtes de sécurité sont dans `vercel.json`, et dans `public/_headers` pour Netlify ou Cloudflare Pages.

---

## Organisation du code

```
src/
├── main.jsx              Point d'entrée (React + ErrorBoundary)
├── App.jsx               État global de l'appli, navigation, synchro
├── styles.js             Styles partagés (objet S) et animations
├── assets/               Emblèmes de rang (.webp) et leur correspondance
├── components/           Éléments réutilisables : barres, graphiques, logo, navigation, vidéo YouTube…
├── data/                 Données : rangs (tiers), exercices, programmes, nutrition
├── lib/                  Logique sans interface : sécurité, synchro cloud, XP, entraînement, stockage
├── ranks/                Moteur et configuration des rangs, emblème (RankBadge), page de progression
├── screens/              Écrans : accueil, séances, exercices, stats, compte, réglages…
├── social/               Amis, défis, chat ; api.js = accès aux données Supabase
└── theme/                Thèmes de couleur et photo de profil
public/
├── sw.js                 Service worker (hors-ligne, notifications de repos)
├── exercices.json        Catalogue d'exercices de secours (si Supabase est injoignable)
└── manifest.json         Installation sur l'écran d'accueil
supabase/                 Schéma SQL + tests de sécurité
tests/                    Tests automatisés (Vitest)
```

Les écrans **Onboarding**, **Éditeur de séance / séance en cours**, **Amis** et **Célébration** sont
chargés à la demande (fichiers JS séparés). Ils sont préchargés en arrière-plan juste après le
démarrage, puis mis en cache par le service worker grâce à `asset-manifest.json`, généré au build.
Ils restent donc disponibles hors-ligne.

---

## Contribuer

1. Créer une branche : `git checkout -b ma-modif`
2. Coder, puis `npm run check` (lint + tests + build)
3. Pousser et ouvrir une pull request : la CI GitHub (`.github/workflows/ci.yml`) relance
   les mêmes vérifications, plus les tests de sécurité SQL sur une base Postgres jetable.

L'historique des versions est dans [CHANGELOG.md](CHANGELOG.md).

## Licence

Tous droits réservés, voir [LICENSE](LICENSE).
