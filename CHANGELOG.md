# Historique des versions

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Les versions suivent
[SemVer](https://semver.org/lang/fr/) : MAJEUR.MINEUR.CORRECTIF.

## [Non publié — exercices perso]

### Ajouté
- **Créer ses propres exercices**, depuis Exos (bouton « ＋ Créer »), depuis l'éditeur de séance ou pendant
  une séance (il est ajouté directement) : nom, muscle principal, jusqu'à 4 muscles secondaires (répartition
  70 / 30 %), type de charge (poids libre, machine, poulie, poids du corps, autre), charge par main,
  charge × répétitions ou durée, matériel et conseils. Un exercice officiel au même nom est signalé.
- Les exercices perso sont suivis (records, progression, XP, objectifs) mais **jamais classés** : ils ne comptent
  ni pour les rangs muscle et global ni dans les classements et défis entre amis.
- **Proposition à l'admin** : avec un compte, la fiche est envoyée dans `exercise_suggestions`
  (`supabase/exercise-suggestions.sql`), sans compte par e-mail. L'admin la valide ou la refuse depuis le
  SQL Editor ; validée, elle devient officielle avec la même clé et l'historique devient classé.
  L'état (en attente, validé, refusé + note) s'affiche sur la fiche de l'exercice.
- Section « Mes exercices » dans le catalogue, modification et archivage. Les exos perso sont synchronisés
  (`apex_customex`) et inclus dans la sauvegarde.
- 7 tests unitaires et 12 vérifications SQL (RLS et validation admin).

## [Non publié]

### Ajouté
- **Journal alimentaire** (Profil → Nutrition) : on note ce qu'on a mangé, repas par repas
  (petit-déjeuner, déjeuner, collation, dîner), et l'appli affiche les calories, protéines, glucides
  et lipides de la journée, avec **ce qu'il reste** par rapport à l'objectif (ou le dépassement).
  - Base de 118 aliments courants (valeurs pour 100 g, portions types), recherche sans accents.
  - Aliments perso créés à partir de l'étiquette, aliments récents, quantité modifiable, suppression.
  - Navigation entre les jours et « Reprendre les repas de la veille ».
  - Synchronisé avec le compte (`apex_food`, `apex_myfoods`) : fusion entre appareils, les suppressions
    ne réapparaissent pas. Le journal garde environ un an d'historique.
- 6 tests automatisés pour cette fonctionnalité.
- **Onglet Nutrition** dans la barre du bas (entre Exos et Amis), avec 3 sous-onglets :
  - **Aujourd'hui** : journal des repas. En cas de **dépassement**, une alerte propose des activités et leur durée
    pour revenir à l'objectif (marche, course, vélo, natation, corde, circuit), avec « C'est fait ✓ » qui les enregistre
    dans Cardio. En **manque** (après 16 h, ou un jour passé), elle propose des en-cas qui comblent ce qui manque,
    protéines en priorité. Le cardio du jour augmente le budget de calories.
  - **Suivi** : graphique des calories par jour sur 7 ou 30 jours avec la **zone visée (objectif ±10 %)**,
    jours dans la zone, moyenne, série en cours et moyennes des macros.
  - **Objectif** : objectif, cibles, infos personnelles, conseils et routines alimentaires.
- **Calcul des calories plus précis** quand l'âge, la taille et le sexe sont connus (Mifflin-St Jeor × niveau
  d'activité ± objectif). Sinon, l'ancienne estimation au poids est gardée. Nouveau réglage : niveau d'activité.
- **Contrôle mensuel** : une fois par mois, en ajoutant un aliment, l'appli demande si le poids, la taille, l'âge,
  l'activité et l'objectif sont à jour. Un nouveau poids est aussi ajouté au suivi du poids (Profil › Mesures).

### Modifié
- Nutrition n'est plus dans Profil : elle a son propre onglet.
- 5 tests automatisés en plus (61 au total).

## [1.3.0] — 2026-12-08

### Ajouté
- **Photo de profil dans le chat** : celle de ton ami s'affiche dans la liste des conversations, en haut de la
  conversation et à côté de ses messages. Les amis sans photo gardent leur initiale.
  - L'appli publie automatiquement une miniature (96 × 96 px, JPEG ≈ 2 à 5 Ko) quand tu ajoutes, changes ou retires
    ta photo. La photo d'origine reste privée.
  - `supabase/avatars.sql` (à lancer une fois) : colonne `profiles.avatar` et fonction `friend_avatars()`.
    Le fichier est purement additif, sans risque pour une base en production. Tant qu'il n'est pas lancé, le chat affiche les initiales comme avant.
  - Sécurité : photo visible uniquement par les amis acceptés, format et taille contrôlés côté serveur et côté appli.
    8 nouvelles vérifications SQL (50 au total) et 2 nouveaux tests unitaires.
- Page de confidentialité mise à jour : la miniature de profil est visible par les amis.

## [1.2.0] — 2026-12-07

### Ajouté
- **Types de série** : normale (par défaut), **échauffement (É)** ou **dégressive (D)**. On change le
  type en touchant le numéro de la série, pendant la séance ou en modifiant une séance de l'historique.
  - L'échauffement est enregistré mais ne compte pas dans les records, les 1RM, les rangs, l'XP, le volume,
    les défis, les badges ni la progression automatique. Le repos qui suit est limité à 60 s.
  - La série dégressive compte comme une série de travail. Elle est enchaînée sans repos après la série précédente.
  - À la séance suivante, les échauffements sont repris en tête et les dégressives gardent leur type.
  - Import Hevy : `warmup` → échauffement, `dropset` → dégressive. L'export CSV a une colonne `type_serie`.
- 13 tests automatisés pour cette fonctionnalité.

### Modifié
- La routine enregistre et compare le nombre de séries **de travail** : les échauffements ne déclenchent plus la question « mettre à jour la routine ? ».

## [1.1.0] — 2026-12-07

Aucun changement visible pour l'utilisateur : réorganisation du code, outils et sécurité.

### Ajouté
- `README.md` complet : installation, variables, base de données, déploiement, organisation du code.
- `.env.example` (variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`).
- `supabase/core.sql` : tables `apex_data`, `profiles`, `friendships`, `challenges`,
  `challenge_members`, avec leurs règles RLS, leurs contraintes et les fonctions `search_profiles`,
  `friends_overview` et `challenge_people`.
- `supabase/tests/rls.test.sql` : 42 vérifications de sécurité exécutées sur une base jetable.
- CI GitHub Actions (lint, tests, build, audit, tests SQL) et mises à jour Dependabot.
- ESLint, Prettier, Vitest ; 29 nouveaux tests (sécurité des imports, CSV Hevy, export CSV,
  niveaux et rangs, XP, nettoyage des stats publiques).
- `ErrorBoundary` : message avec bouton « Recharger » au lieu d'un écran blanc en cas de plantage,
  y compris après une mise à jour.
- `public/_headers` : en-têtes de sécurité pour Netlify / Cloudflare Pages.
- Libellés `aria-label` sur les boutons qui n'affichent qu'une icône (×, ‹, ›, +, −…).
- `LICENSE`, `CHANGELOG.md`, `.nvmrc`.

### Modifié
- `src/App.jsx` (6 763 lignes) découpé en une quarantaine de fichiers (`components/`, `data/`,
  `lib/`, `screens/`, `social/`, `theme/`…). Le découpage a été vérifié automatiquement :
  le texte et les captures d'écran sont identiques avant et après, sur 12 écrans, en ligne et hors-ligne.
- Emblèmes de rang : extraits du code (base64) vers 27 fichiers `.webp`.
- Chargement à la demande des écrans Onboarding, Éditeur de séance, Amis et Célébration.
  Bundle principal : 1 267 Ko → 434 Ko (731 Ko → 135 Ko compressé).
- Service worker (`apex-v8`) : met en cache les écrans chargés à la demande et les emblèmes grâce à
  `asset-manifest.json`, généré au build, et ne les supprime plus par erreur.
- `SECURITY.md` mis à jour.
- Tests du moteur de rangs migrés de `node:test` vers Vitest.

### Supprimé
- Code mort : anciens écrans `Overview` et `Muscles`, fonctions `hexPoints`, `starPoints`,
  `levelFromXP`, `ytSearchEmbed` et quelques variables jamais utilisées.

## [1.0.0]
- Version initiale.
