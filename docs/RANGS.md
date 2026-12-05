# Rangs par muscle — défis de passage

Ce document décrit le système de rangs qui remplace l'ancien calcul par score. Pour régler une valeur, on modifie `src/ranks/config.js`. On ne touche ni à la logique ni à l'écran.

## Pourquoi l'ancien système était trop facile

Avant, le rang d'un muscle était la **moyenne des scores des seuls exercices enregistrés**. Un utilisateur qui avait noté un seul bon développé couché obtenait directement un rang élevé en Pectoraux. Aucun minimum de volume n'était exigé et il n'y avait aucune étape : on pouvait aller de Bronze à Grand Maître en une seule séance. Avec le profil de test (58 kg, un 1RM de 120 kg au développé couché enregistré une fois), l'ancien calcul donne **Grand Maître 2**. Le nouveau donne **Non classé**.

## Règles

### 1. Échelle fixe
Bronze → Argent → Or → Platine → Diamant → Maître → Grand Maître → Challenger (8 rangs).
On ne peut monter que d'un rang à la fois, et uniquement en réussissant un défi. Le score ne fait plus monter de rang.
Les paliers 1 → 3 affichés sur l'emblème montrent seulement **la préparation au prochain défi**.

### 2. Condition minimale pour être classé (« Non classé » sinon)
Il faut au moins **3 exercices différents** qui travaillent le muscle, la part du muscle dans l'exercice étant d'au moins 30 % (`ex.muscles[m] ≥ 0.3`). Chacun de ces exercices doit avoir été fait sur **3 séances**, c'est-à-dire 3 jours différents.
Quand la condition est remplie, le muscle passe en **Bronze**. Exception par défaut : Mollets, où 2 exercices suffisent.

### 3. Débloquer le défi (prouver qu'on en est capable)
On regarde la meilleure série des **60 derniers jours** sur chacun des 10 exercices du défi, comparée à l'objectif en équivalent 1RM (formule d'Epley, déjà utilisée dans l'appli). Pour les exercices au poids du corps et chronométrés, on compare directement les répétitions ou la durée.
Le défi est débloqué si :
- au moins **7 exercices sur 10** sont à **90 % ou plus** de leur objectif ;
- **et** la préparation moyenne sur les 10 exercices (plafonnée à 100 % par exercice) atteint au moins **85 %**.

En pratique, il faut déjà pratiquer la plupart des exercices du défi à un niveau proche des objectifs.

### 4. Réussir le défi
- Quand l'utilisateur lance le défi, une **tentative de 14 jours** commence. Les objectifs (en kg) sont **calculés une fois pour toutes** avec le poids de corps du jour du lancement, ce qui empêche de les faire baisser en perdant du poids pendant la tentative.
- Un exercice est validé par **une série enregistrée pendant la tentative** qui atteint l'objectif. En mode `strict` (par défaut), il faut à la fois la charge et les répétitions, ou bien la durée. Les séries faites avant le lancement ne comptent pas.
- Les **10 exercices validés** donnent une montée d'un rang. Il n'y a pas de réussite partielle.
- Si les 14 jours passent sans les 10 validations, c'est un **échec**. Même chose en cas d'abandon. On peut retenter après **3 jours**, à condition que le défi soit toujours débloqué (perfs récentes).
- La validation est **recalculée à partir de l'historique**. Supprimer une séance ou synchroniser un autre appareil donne donc toujours un résultat cohérent.

### 5. Objectifs liés au poids de corps
Chaque objectif est un multiple du poids de corps : `charge = x × PDC_effectif`, arrondi à 0,5 kg.
- Exercice chargé : charge sur la barre ou la machine, **par main** pour les haltères.
- Exercice au poids du corps : `x` est le **lest** ajouté (0 = poids du corps seul, et l'objectif porte alors sur les répétitions).
- Exercice chronométré : une durée.

`PDC_effectif = 75 × (PDC / 75)^0.67` est une correction allométrique, sur le même principe que les coefficients Wilks et DOTS. À 75 kg, rien ne change. Un pratiquant léger doit soulever un peu plus que son simple multiple, et un pratiquant lourd un peu moins. Pour revenir à un multiple pur du poids de corps, mettre `BW_SCALING_EXP: 1`.

## Valeurs par défaut (toutes dans `src/ranks/config.js`)

| Paramètre | Défaut | Rôle |
|---|---|---|
| `MIN_DISTINCT_EXERCISES` | 3 (Mollets : 2) | exercices différents pour être classé |
| `MIN_SESSIONS_PER_EXERCISE` | 3 | séances (jours) par exercice |
| `MIN_MUSCLE_SHARE` | 0.3 | part minimale du muscle dans l'exercice |
| `BW_SCALING_EXP` | 0.67 | correction du poids de corps (1 = multiple pur) |
| `RECENT_DAYS` | 60 | fenêtre des performances récentes |
| `SLOT_READY` | 0.9 | seuil « exercice prêt » |
| `MIN_READY_SLOTS` | 7 | exercices prêts nécessaires sur 10 |
| `MIN_AVG_READINESS` | 0.85 | préparation moyenne minimale |
| `ATTEMPT_DAYS` | 14 | durée d'une tentative |
| `RETRY_COOLDOWN_DAYS` | 3 | délai avant de retenter |
| `MIN_DAYS_BETWEEN_PROMOTIONS` | 0 | délai minimal entre deux montées |
| `VALIDATION` | `strict` | `strict` (charge ET reps) ou `e1rm` (équivalence 1RM) |
| `MIGRATION_MODE` | `recompute` | voir « Migration » |

**Calibrage des objectifs.** Pour chaque exercice, on fixe le 1RM du rang Challenger (niveau « élite » des standards de force usuels, en × PDC à 75 kg). Les autres rangs en sont des fractions : Argent 36 %, Or 46 %, Platine 56 %, Diamant 66 %, Maître 77 %, Grand Maître 88 %, Challenger 100 %. Ces fractions sont ensuite converties au nombre de répétitions de l'exercice. Les exercices au poids du corps et chronométrés ont des échelles faites à la main. Toutes ces valeurs restent des **points de départ** : il faut les ajuster avec les données réelles des utilisateurs, par exemple pour qu'environ 1 % des utilisateurs classés atteignent Challenger.

Pour voir le barème complet à n'importe quel poids : `node scripts/bareme.mjs 58` (ou `node scripts/bareme.mjs 80 pecs`).

## Structure des données

### Côté appli (local d'abord, synchronisé)
- **Utilisateur** : `apex_profile.bodyweight` (kg).
- **Muscles** : `MUSCLES` dans App.jsx et la table `muscle_groups` (10 groupes).
- **Exercices** : table `exercises` (`muscles` = répartition par muscle, `bodyweight`, `per_hand`, `is_time`).
- **Performances** : `apex_history` = `[{ id, date, exercises: [{ key, sets: [{ weight, reps, secs, pd }] }] }]` (déjà existant).
- **Défis** : `CHALLENGES[muscle] = [{ ex, reps, x?, secs? } × 10]` (config.js) ; valeurs en tableaux de 7, une case par rang visé.
- **Rangs** : nouvelle clé `apex_ranks`, synchronisée dans `apex_data` et fusionnée par `mergeRanks` (le rang le plus haut l'emporte) :

```js
{
  version: 2,
  createdAt: 1764950000000,
  migration: { at, mode: "recompute", legacy: { pecs: { tier: "grandmaitre", label: "Grand Maître 2" } } },
  muscles: {
    pecs: {
      tierIdx: 0,                 // rang atteint (0 = Bronze) ; « Non classé » tant que la condition n'est pas remplie
      rankedAt: null,             // date d'entrée en Bronze
      forcedRanked: false,        // migration en mode "bronze"
      promotions: [{ tierIdx: 1, at, attemptId }],
      attempt: {                  // tentative en cours (ou null)
        id, toTier: 1, startedAt, expiresAt, bodyweight: 58,
        slots: [{ exKey: "bench", kind: "load", reps: 5, x: 0.575, kg: 36.5, perHand: false }, ...],
      },
      attempts: [{ id, toTier, startedAt, endedAt, result: "success" | "failed" | "abandoned", validated: 7 }],
    },
  },
}
```

### Côté serveur (optionnel) : `supabase/ranks.sql`
Ce fichier crée `rank_tiers`, `rank_challenge_slots`, `rank_settings` (pour régler les défis depuis Supabase), ainsi que `user_muscle_ranks` et `rank_attempts` (pour les classements et une validation côté serveur, écriture réservée au service role).

## Fichiers

| Fichier | Contenu |
|---|---|
| `src/ranks/config.js` | rangs, réglages, 10 exercices × 7 objectifs par muscle |
| `src/ranks/engine.js` | logique pure : éligibilité, déblocage, tentative, validation, migration, fusion |
| `src/ranks/RankChallenges.jsx` | écran « Défis de rang » (Profil › Rangs) |
| `src/ranks/engine.test.mjs` | tests : `node --test src/ranks/engine.test.mjs` |
| `src/App.jsx` | branchement : état `apex_ranks`, scores d'affichage, fin de séance, synchro, barème |
| `supabase/ranks.sql` | schéma serveur de référence |
| `scripts/bareme.mjs` | barème complet en Markdown |

**Faire évoluer le système** : ajouter un muscle revient à ajouter une entrée dans `CHALLENGES`. Un rang supplémentaire demande une entrée dans `TIERS` et une 8ᵉ case dans les tableaux. Pour un autre mode de validation, modifier `setMeetsTarget`. Les écrans ne contiennent aucune règle.

## Migration des utilisateurs déjà classés

Recommandation, appliquée par défaut (`MIGRATION_MODE: "recompute"`) :
1. Au premier lancement de la nouvelle version, on calcule l'**ancien rang** de chaque muscle et on le garde dans `migration.legacy`. Il est affiché en petit (« ancien : Grand Maître 2 ») et ne donne aucun avantage.
2. Tout le monde repart de **Bronze**. Un muscle reste affiché **« Non classé »** tant que la condition minimale n'est pas remplie, ce qui est calculé immédiatement sur l'historique existant. Un utilisateur régulier se retrouve donc tout de suite en Bronze sur ses muscles travaillés.
3. Ensuite, la montée se fait par les défis, comme pour tout le monde. Les utilisateurs réellement forts débloquent les défis sans attendre, puisque leurs perfs récentes comptent, et peuvent enchaîner un défi par séance.

Option `MIGRATION_MODE: "bronze"` : les muscles qui avaient un rang sont placés en Bronze d'office, même si la condition minimale n'est pas remplie. C'est plus doux, mais cela laisse classés des muscles avec très peu de données. À éviter si le but est la fiabilité.

À prévoir côté produit : un message unique du type « Les rangs changent : chaque rang se gagne maintenant par un défi. Ton ancien rang reste visible pour mémoire. »

## Limites connues
- Les séries sont saisies par l'utilisateur et le calcul se fait sur l'appareil. Pour des classements publics fiables, il faudrait valider les défis côté serveur (tables `rank_attempts` et `user_muscle_ranks`, écriture par une Edge Function).
- Les barres de rang **par exercice** (fiche d'un exercice) gardent l'ancien calcul de score, avec la nouvelle échelle à 8 rangs. Elles indiquent un niveau sur cet exercice, pas le rang du muscle.
- Platine réutilise l'emblème Émeraude recoloré (`imgFilter`) en attendant un emblème dédié.
- Certains exercices du défi viennent de la base étendue (noms en anglais) ; on peut les remplacer dans `config.js`.

## Annexe — barème à 75 kg

### pecs

| Exercice | Argent | Or | Platine | Diamant | Maître | Grand Maître | Challenger |
|---|---|---|---|---|---|---|---|
| Développé couché | 43 kg × 5 | 54,5 kg × 5 | 67,5 kg × 5 | 79 kg × 5 | 90 kg × 5 | 105 kg × 5 | 120 kg × 5 |
| Développé incliné | 35,5 kg × 5 | 45 kg × 5 | 56,5 kg × 5 | 65,5 kg × 5 | 75 kg × 5 | 86,5 kg × 5 | 101,5 kg × 5 |
| Développé couché haltères | 16,5 kg/main × 8 | 21 kg/main × 8 | 26,5 kg/main × 8 | 30 kg/main × 8 | 35,5 kg/main × 8 | 41,5 kg/main × 8 | 47 kg/main × 8 |
| Développé incliné haltères | 14,5 kg/main × 8 | 19 kg/main × 8 | 22,5 kg/main × 8 | 26,5 kg/main × 8 | 32 kg/main × 8 | 35,5 kg/main × 8 | 39,5 kg/main × 8 |
| Decline Barbell Bench Press | 43 kg × 5 | 56,5 kg × 5 | 67,5 kg × 5 | 79 kg × 5 | 94 kg × 5 | 109 kg × 5 | 124 kg × 5 |
| Écarté | 10 kg/main × 10 | 13 kg/main × 10 | 15 kg/main × 10 | 18 kg/main × 10 | 21 kg/main × 10 | 24,5 kg/main × 10 | 26,5 kg/main × 10 |
| Butterfly | 24,5 kg × 12 | 32 kg × 12 | 39,5 kg × 12 | 47 kg × 12 | 54,5 kg × 12 | 62 kg × 12 | 69,5 kg × 12 |
| Machine Bench Press | 35,5 kg × 8 | 47 kg × 8 | 56,5 kg × 8 | 65,5 kg × 8 | 79 kg × 8 | 90 kg × 8 | 101,5 kg × 8 |
| Pompes | 12 reps au poids du corps | 20 reps au poids du corps | 30 reps au poids du corps | 40 reps au poids du corps | 50 reps au poids du corps | 60 reps au poids du corps | 75 reps au poids du corps |
| Dips | 5 reps au poids du corps | 10 reps au poids du corps | 15 reps au poids du corps | PDC + 11,5 kg × 8 | PDC + 22,5 kg × 8 | PDC + 34 kg × 8 | PDC + 45 kg × 8 |

### dos

| Exercice | Argent | Or | Platine | Diamant | Maître | Grand Maître | Challenger |
|---|---|---|---|---|---|---|---|
| Soulevé de terre | 64 kg × 5 | 82,5 kg × 5 | 97,5 kg × 5 | 116,5 kg × 5 | 135 kg × 5 | 154 kg × 5 | 176,5 kg × 5 |
| Rowing barre | 32 kg × 8 | 41,5 kg × 8 | 50,5 kg × 8 | 58 kg × 8 | 67,5 kg × 8 | 79 kg × 8 | 90 kg × 8 |
| Rowing haltère | 18 kg/main × 8 | 22,5 kg/main × 8 | 28 kg/main × 8 | 34 kg/main × 8 | 39,5 kg/main × 8 | 45 kg/main × 8 | 50,5 kg/main × 8 |
| Tirage vertical | 28 kg × 8 | 37,5 kg × 8 | 45 kg × 8 | 52,5 kg × 8 | 62 kg × 8 | 71,5 kg × 8 | 79 kg × 8 |
| Tirage horizontal | 28 kg × 10 | 35,5 kg × 10 | 45 kg × 10 | 52,5 kg × 10 | 60 kg × 10 | 69,5 kg × 10 | 79 kg × 10 |
| Tractions | 3 reps au poids du corps | 6 reps au poids du corps | 10 reps au poids du corps | PDC + 11,5 kg × 5 | PDC + 22,5 kg × 5 | PDC + 34 kg × 5 | PDC + 49 kg × 5 |
| Tractions supination | 4 reps au poids du corps | 7 reps au poids du corps | 11 reps au poids du corps | PDC + 15 kg × 5 | PDC + 26,5 kg × 5 | PDC + 37,5 kg × 5 | PDC + 52,5 kg × 5 |
| Rack Pulls | 69,5 kg × 5 | 90 kg × 5 | 109 kg × 5 | 127,5 kg × 5 | 150 kg × 5 | 169 kg × 5 | 191,5 kg × 5 |
| Face pull | 11,5 kg × 12 | 15 kg × 12 | 18 kg × 12 | 21 kg × 12 | 24,5 kg × 12 | 28 kg × 12 | 32 kg × 12 |
| Tirage Corde Bras Tendus | 16 kg × 12 | 19,5 kg × 12 | 24,5 kg × 12 | 28 kg × 12 | 34 kg × 12 | 37,5 kg × 12 | 43 kg × 12 |

### epaules

| Exercice | Argent | Or | Platine | Diamant | Maître | Grand Maître | Challenger |
|---|---|---|---|---|---|---|---|
| Développé militaire | 26,5 kg × 5 | 34 kg × 5 | 41,5 kg × 5 | 49 kg × 5 | 56,5 kg × 5 | 65,5 kg × 5 | 73 kg × 5 |
| Développé épaules haltères | 11,5 kg/main × 8 | 14,5 kg/main × 8 | 17,5 kg/main × 8 | 20,5 kg/main × 8 | 24,5 kg/main × 8 | 26,5 kg/main × 8 | 30 kg/main × 8 |
| Élévations latérales | 6 kg/main × 12 | 7,5 kg/main × 12 | 9 kg/main × 12 | 10,5 kg/main × 12 | 12 kg/main × 12 | 14,5 kg/main × 12 | 16 kg/main × 12 |
| Oiseau (arrière d'épaule) | 5,5 kg/main × 12 | 7 kg/main × 12 | 8,5 kg/main × 12 | 10 kg/main × 12 | 11,5 kg/main × 12 | 13,5 kg/main × 12 | 15 kg/main × 12 |
| Shrugs (trapèzes) | 45 kg × 10 | 56,5 kg × 10 | 69,5 kg × 10 | 82,5 kg × 10 | 94 kg × 10 | 109 kg × 10 | 124 kg × 10 |
| Arnold Dumbbell Press | 10 kg/main × 8 | 13 kg/main × 8 | 15 kg/main × 8 | 18 kg/main × 8 | 21 kg/main × 8 | 24,5 kg/main × 8 | 28 kg/main × 8 |
| Élévation Frontale (Haltère) | 6 kg/main × 12 | 7,5 kg/main × 12 | 9 kg/main × 12 | 10,5 kg/main × 12 | 12 kg/main × 12 | 14,5 kg/main × 12 | 16 kg/main × 12 |
| Upright Barbell Row | 19,5 kg × 10 | 24,5 kg × 10 | 30 kg × 10 | 35,5 kg × 10 | 41,5 kg × 10 | 47 kg × 10 | 52,5 kg × 10 |
| Push Press | 32 kg × 5 | 41,5 kg × 5 | 50,5 kg × 5 | 60 kg × 5 | 69,5 kg × 5 | 79 kg × 5 | 90 kg × 5 |
| Cable Seated Lateral Raise | 6 kg × 12 | 7,5 kg × 12 | 9 kg × 12 | 10,5 kg × 12 | 12 kg × 12 | 14,5 kg × 12 | 16 kg × 12 |

### biceps

| Exercice | Argent | Or | Platine | Diamant | Maître | Grand Maître | Challenger |
|---|---|---|---|---|---|---|---|
| Curl biceps barre | 18 kg × 8 | 22,5 kg × 8 | 28 kg × 8 | 34 kg × 8 | 39,5 kg × 8 | 45 kg × 8 | 50,5 kg × 8 |
| Curl haltères | 10 kg/main × 8 | 13 kg/main × 8 | 15 kg/main × 8 | 18 kg/main × 8 | 21 kg/main × 8 | 24,5 kg/main × 8 | 28 kg/main × 8 |
| Curl marteau | 11,5 kg/main × 8 | 14,5 kg/main × 8 | 17,5 kg/main × 8 | 20,5 kg/main × 8 | 24,5 kg/main × 8 | 26,5 kg/main × 8 | 30 kg/main × 8 |
| Curl pupitre | 15 kg × 8 | 19,5 kg × 8 | 24,5 kg × 8 | 28 kg × 8 | 34 kg × 8 | 37,5 kg × 8 | 43 kg × 8 |
| EZ-Bar Curl | 18 kg × 8 | 22,5 kg × 8 | 28 kg × 8 | 34 kg × 8 | 39,5 kg × 8 | 45 kg × 8 | 50,5 kg × 8 |
| Concentration Curls | 8,5 kg/main × 10 | 10,5 kg/main × 10 | 13 kg/main × 10 | 15 kg/main × 10 | 17,5 kg/main × 10 | 19,5 kg/main × 10 | 22,5 kg/main × 10 |
| Incline Dumbbell Curl | 7,5 kg/main × 10 | 10 kg/main × 10 | 12 kg/main × 10 | 14,5 kg/main × 10 | 16,5 kg/main × 10 | 19 kg/main × 10 | 22 kg/main × 10 |
| Curl Biceps (Poulie) | 16,5 kg × 10 | 21 kg × 10 | 24,5 kg × 10 | 30 kg × 10 | 34 kg × 10 | 39,5 kg × 10 | 45 kg × 10 |
| Drag Curl | 16 kg × 8 | 20,5 kg × 8 | 24,5 kg × 8 | 30 kg × 8 | 34 kg × 8 | 39,5 kg × 8 | 45 kg × 8 |
| Tractions supination | 4 reps au poids du corps | 7 reps au poids du corps | 11 reps au poids du corps | PDC + 15 kg × 5 | PDC + 26,5 kg × 5 | PDC + 37,5 kg × 5 | PDC + 52,5 kg × 5 |

### triceps

| Exercice | Argent | Or | Platine | Diamant | Maître | Grand Maître | Challenger |
|---|---|---|---|---|---|---|---|
| Dips | 5 reps au poids du corps | 10 reps au poids du corps | 15 reps au poids du corps | PDC + 11,5 kg × 8 | PDC + 22,5 kg × 8 | PDC + 34 kg × 8 | PDC + 45 kg × 8 |
| Extension triceps poulie | 18 kg × 10 | 22,5 kg × 10 | 28 kg × 10 | 34 kg × 10 | 39,5 kg × 10 | 45 kg × 10 | 50,5 kg × 10 |
| Barre au front | 18 kg × 8 | 22,5 kg × 8 | 28 kg × 8 | 34 kg × 8 | 39,5 kg × 8 | 45 kg × 8 | 50,5 kg × 8 |
| Extension nuque | 13,5 kg × 10 | 16,5 kg × 10 | 20,5 kg × 10 | 24,5 kg × 10 | 28 kg × 10 | 32 kg × 10 | 37,5 kg × 10 |
| Close-Grip Barbell Bench Press | 37,5 kg × 5 | 47 kg × 5 | 58 kg × 5 | 67,5 kg × 5 | 79 kg × 5 | 90 kg × 5 | 101,5 kg × 5 |
| JM Press | 26,5 kg × 8 | 34 kg × 8 | 41,5 kg × 8 | 49 kg × 8 | 56,5 kg × 8 | 65,5 kg × 8 | 73 kg × 8 |
| Cable Rope Overhead Triceps Extension | 13 kg × 12 | 16 kg × 12 | 19,5 kg × 12 | 22,5 kg × 12 | 26,5 kg × 12 | 30 kg × 12 | 35,5 kg × 12 |
| Dumbbell One-Arm Triceps Extension | 5,5 kg/main × 10 | 7 kg/main × 10 | 8,5 kg/main × 10 | 10 kg/main × 10 | 12 kg/main × 10 | 13,5 kg/main × 10 | 15 kg/main × 10 |
| Push-Ups - Close Triceps Position | 8 reps au poids du corps | 15 reps au poids du corps | 22 reps au poids du corps | 30 reps au poids du corps | 38 reps au poids du corps | 46 reps au poids du corps | 55 reps au poids du corps |
| Machine Triceps Extension | 20,5 kg × 10 | 26,5 kg × 10 | 32 kg × 10 | 37,5 kg × 10 | 43 kg × 10 | 49 kg × 10 | 56,5 kg × 10 |

### quads

| Exercice | Argent | Or | Platine | Diamant | Maître | Grand Maître | Challenger |
|---|---|---|---|---|---|---|---|
| Squat | 58 kg × 5 | 73 kg × 5 | 90 kg × 5 | 105 kg × 5 | 124 kg × 5 | 142,5 kg × 5 | 161,5 kg × 5 |
| Squat avant | 47 kg × 5 | 60 kg × 5 | 71,5 kg × 5 | 86,5 kg × 5 | 97,5 kg × 5 | 112,5 kg × 5 | 127,5 kg × 5 |
| Presse à cuisses | 86,5 kg × 10 | 109 kg × 10 | 131,5 kg × 10 | 157,5 kg × 10 | 184 kg × 10 | 206,5 kg × 10 | 236,5 kg × 10 |
| Hack squat | 56,5 kg × 8 | 71,5 kg × 8 | 86,5 kg × 8 | 101,5 kg × 8 | 120 kg × 8 | 135 kg × 8 | 154 kg × 8 |
| Leg extension | 24,5 kg × 12 | 30 kg × 12 | 37,5 kg × 12 | 45 kg × 12 | 52,5 kg × 12 | 58 kg × 12 | 67,5 kg × 12 |
| Fentes | 15 kg/main × 8 | 19,5 kg/main × 8 | 24,5 kg/main × 8 | 28 kg/main × 8 | 34 kg/main × 8 | 37,5 kg/main × 8 | 43 kg/main × 8 |
| Goblet Squat | 19,5 kg × 10 | 24,5 kg × 10 | 30 kg × 10 | 35,5 kg × 10 | 41,5 kg × 10 | 47 kg × 10 | 52,5 kg × 10 |
| Dumbbell Step Ups | 13,5 kg/main × 8 | 17,5 kg/main × 8 | 20,5 kg/main × 8 | 24,5 kg/main × 8 | 28 kg/main × 8 | 32 kg/main × 8 | 37,5 kg/main × 8 |
| Barbell Walking Lunge | 30 kg × 8 | 37,5 kg × 8 | 47 kg × 8 | 54,5 kg × 8 | 64 kg × 8 | 73 kg × 8 | 82,5 kg × 8 |
| Box Squat | 58 kg × 5 | 73 kg × 5 | 90 kg × 5 | 105 kg × 5 | 124 kg × 5 | 142,5 kg × 5 | 161,5 kg × 5 |

### ischios

| Exercice | Argent | Or | Platine | Diamant | Maître | Grand Maître | Challenger |
|---|---|---|---|---|---|---|---|
| Soulevé de terre roumain | 52,5 kg × 5 | 67,5 kg × 5 | 82,5 kg × 5 | 97,5 kg × 5 | 112,5 kg × 5 | 131,5 kg × 5 | 146,5 kg × 5 |
| Leg curl allongé | 17,5 kg × 10 | 22 kg × 10 | 26,5 kg × 10 | 32 kg × 10 | 37,5 kg × 10 | 41,5 kg × 10 | 49 kg × 10 |
| Leg curl assis | 19,5 kg × 10 | 24,5 kg × 10 | 30 kg × 10 | 35,5 kg × 10 | 41,5 kg × 10 | 47 kg × 10 | 52,5 kg × 10 |
| Good Morning | 32 kg × 8 | 41,5 kg × 8 | 50,5 kg × 8 | 58 kg × 8 | 67,5 kg × 8 | 79 kg × 8 | 90 kg × 8 |
| Stiff-Legged Barbell Deadlift | 50,5 kg × 5 | 65,5 kg × 5 | 79 kg × 5 | 94 kg × 5 | 109 kg × 5 | 124 kg × 5 | 142,5 kg × 5 |
| Stiff-Legged Dumbbell Deadlift | 20,5 kg/main × 8 | 26,5 kg/main × 8 | 32 kg/main × 8 | 37,5 kg/main × 8 | 43 kg/main × 8 | 49 kg/main × 8 | 56,5 kg/main × 8 |
| Standing Leg Curl | 8,5 kg × 10 | 10,5 kg × 10 | 13,5 kg × 10 | 16 kg × 10 | 18 kg × 10 | 21 kg × 10 | 24,5 kg × 10 |
| Sumo Deadlift | 67,5 kg × 5 | 86,5 kg × 5 | 105 kg × 5 | 124 kg × 5 | 142,5 kg × 5 | 165 kg × 5 | 187,5 kg × 5 |
| Natural Glute Ham Raise | 1 reps au poids du corps | 2 reps au poids du corps | 4 reps au poids du corps | 6 reps au poids du corps | 8 reps au poids du corps | 11 reps au poids du corps | 15 reps au poids du corps |
| Reverse Hyperextension | 24,5 kg × 10 | 32 kg × 10 | 37,5 kg × 10 | 45 kg × 10 | 52,5 kg × 10 | 60 kg × 10 | 67,5 kg × 10 |

### fessiers

| Exercice | Argent | Or | Platine | Diamant | Maître | Grand Maître | Challenger |
|---|---|---|---|---|---|---|---|
| Hip thrust | 67,5 kg × 8 | 86,5 kg × 8 | 105 kg × 8 | 124 kg × 8 | 146,5 kg × 8 | 165 kg × 8 | 191,5 kg × 8 |
| Glute bridge | 52,5 kg × 10 | 67,5 kg × 10 | 82,5 kg × 10 | 97,5 kg × 10 | 112,5 kg × 10 | 127,5 kg × 10 | 146,5 kg × 10 |
| Abduction (machine) | 28 kg × 15 | 37,5 kg × 15 | 45 kg × 15 | 52,5 kg × 15 | 62 kg × 15 | 71,5 kg × 15 | 79 kg × 15 |
| Pull Through | 21 kg × 12 | 26,5 kg × 12 | 34 kg × 12 | 39,5 kg × 12 | 45 kg × 12 | 52,5 kg × 12 | 58 kg × 12 |
| One-Legged Cable Kickback | 10 kg × 12 | 12 kg × 12 | 15 kg × 12 | 18 kg × 12 | 21 kg × 12 | 24,5 kg × 12 | 26,5 kg × 12 |
| Single Leg Glute Bridge | 10 reps au poids du corps | 15 reps au poids du corps | 20 reps au poids du corps | 25 reps au poids du corps | 30 reps au poids du corps | 40 reps au poids du corps | 50 reps au poids du corps |
| Fentes | 15 kg/main × 8 | 19,5 kg/main × 8 | 24,5 kg/main × 8 | 28 kg/main × 8 | 34 kg/main × 8 | 37,5 kg/main × 8 | 43 kg/main × 8 |
| Sumo Deadlift | 67,5 kg × 5 | 86,5 kg × 5 | 105 kg × 5 | 124 kg × 5 | 142,5 kg × 5 | 165 kg × 5 | 187,5 kg × 5 |
| Dumbbell Step Ups | 13,5 kg/main × 8 | 17,5 kg/main × 8 | 20,5 kg/main × 8 | 24,5 kg/main × 8 | 28 kg/main × 8 | 32 kg/main × 8 | 37,5 kg/main × 8 |
| Adduction Hanche | 22,5 kg × 15 | 30 kg × 15 | 35,5 kg × 15 | 43 kg × 15 | 50,5 kg × 15 | 58 kg × 15 | 65,5 kg × 15 |

### abdos

| Exercice | Argent | Or | Platine | Diamant | Maître | Grand Maître | Challenger |
|---|---|---|---|---|---|---|---|
| Gainage | 60 s | 90 s | 120 s | 150 s | 180 s | 240 s | 300 s |
| Relevés de jambes | 8 reps au poids du corps | 12 reps au poids du corps | 16 reps au poids du corps | 20 reps au poids du corps | 25 reps au poids du corps | 30 reps au poids du corps | 40 reps au poids du corps |
| Hanging Leg Raise | 3 reps au poids du corps | 6 reps au poids du corps | 9 reps au poids du corps | 12 reps au poids du corps | 15 reps au poids du corps | 20 reps au poids du corps | 25 reps au poids du corps |
| Crunch | 19,5 kg × 15 | 24,5 kg × 15 | 30 kg × 15 | 35,5 kg × 15 | 43 kg × 15 | 49 kg × 15 | 54,5 kg × 15 |
| Cable Crunch | 22,5 kg × 15 | 30 kg × 15 | 35,5 kg × 15 | 43 kg × 15 | 50,5 kg × 15 | 58 kg × 15 | 65,5 kg × 15 |
| Ab Roller | 5 reps au poids du corps | 10 reps au poids du corps | 15 reps au poids du corps | 20 reps au poids du corps | 25 reps au poids du corps | 30 reps au poids du corps | 40 reps au poids du corps |
| Ab Crunch Machine | 24,5 kg × 12 | 32 kg × 12 | 39,5 kg × 12 | 47 kg × 12 | 54,5 kg × 12 | 62 kg × 12 | 69,5 kg × 12 |
| Decline Crunch | 10 reps au poids du corps | 15 reps au poids du corps | 20 reps au poids du corps | 30 reps au poids du corps | 40 reps au poids du corps | 50 reps au poids du corps | 60 reps au poids du corps |
| Pallof Press | 10,5 kg × 12 | 13,5 kg × 12 | 16,5 kg × 12 | 19,5 kg × 12 | 22,5 kg × 12 | 26,5 kg × 12 | 30 kg × 12 |
| Jackknife Sit-Up | 8 reps au poids du corps | 12 reps au poids du corps | 16 reps au poids du corps | 20 reps au poids du corps | 25 reps au poids du corps | 30 reps au poids du corps | 40 reps au poids du corps |

### mollets

| Exercice | Argent | Or | Platine | Diamant | Maître | Grand Maître | Challenger |
|---|---|---|---|---|---|---|---|
| Mollets debout | 50,5 kg × 12 | 64 kg × 12 | 79 kg × 12 | 94 kg × 12 | 109 kg × 12 | 124 kg × 12 | 139 kg × 12 |
| Mollets assis | 30 kg × 15 | 39,5 kg × 15 | 47 kg × 15 | 56,5 kg × 15 | 65,5 kg × 15 | 75 kg × 15 | 86,5 kg × 15 |
| Mollets à la presse | 65,5 kg × 15 | 82,5 kg × 15 | 101,5 kg × 15 | 120 kg × 15 | 139 kg × 15 | 157,5 kg × 15 | 180 kg × 15 |
| Donkey Calf Raises | 39,5 kg × 15 | 50,5 kg × 15 | 62 kg × 15 | 73 kg × 15 | 86,5 kg × 15 | 97,5 kg × 15 | 109 kg × 15 |
| Smith Machine Calf Raise | 50,5 kg × 12 | 64 kg × 12 | 79 kg × 12 | 94 kg × 12 | 109 kg × 12 | 124 kg × 12 | 139 kg × 12 |
| Standing Dumbbell Calf Raise | 11,5 kg/main × 15 | 14,5 kg/main × 15 | 17,5 kg/main × 15 | 20,5 kg/main × 15 | 24,5 kg/main × 15 | 28 kg/main × 15 | 32 kg/main × 15 |
| Dumbbell Seated One-Leg Calf Raise | 13,5 kg/main × 15 | 17,5 kg/main × 15 | 21 kg/main × 15 | 24,5 kg/main × 15 | 28 kg/main × 15 | 34 kg/main × 15 | 37,5 kg/main × 15 |
| Rocking Standing Calf Raise | 43 kg × 12 | 54,5 kg × 12 | 65,5 kg × 12 | 79 kg × 12 | 90 kg × 12 | 105 kg × 12 | 116,5 kg × 12 |
| Standing Barbell Calf Raise | 47 kg × 12 | 60 kg × 12 | 71,5 kg × 12 | 86,5 kg × 12 | 97,5 kg × 12 | 112,5 kg × 12 | 127,5 kg × 12 |
| Calf Raise On A Dumbbell | 15 reps au poids du corps | 20 reps au poids du corps | 25 reps au poids du corps | 30 reps au poids du corps | 35 reps au poids du corps | 40 reps au poids du corps | 50 reps au poids du corps |

