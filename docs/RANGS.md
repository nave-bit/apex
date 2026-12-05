# Rang global — défis de passage

Pour régler une valeur, il suffit de modifier `src/ranks/config.js` : la logique et les écrans ne contiennent aucune valeur en dur.

## Règles

1. **Échelle fixe** : Bronze → Argent → Or → Platine → Diamant → Maître → Grand Maître → Challenger. On monte d'un seul rang à la fois, et uniquement en réussissant un défi. Les paliers 1 → 3 affichés sur l'emblème montrent la préparation au défi suivant.
2. **Être classé** : un groupe musculaire est « classé » dès qu'on a fait au moins 3 exercices différents qui le travaillent, chacun sur 3 séances (2 exercices suffisent pour les mollets). Le rang global apparaît, en Bronze, quand **au moins 3 groupes** sont classés. Avant cela, l'utilisateur est « Non classé ».
3. **Un défi par rang** : le défi « Argent » sert à passer de Bronze à Argent, le défi « Or » d'Argent à Or, et ainsi de suite. Chaque défi compte **10 exercices, un par groupe musculaire** (pectoraux, dos, épaules, biceps, triceps, quadriceps, ischios, fessiers, abdos, mollets). Les objectifs sont exprimés en multiple du poids de corps, et les exercices deviennent plus exigeants à chaque rang : machines et haltères pour Argent et Or, barre et lest ensuite.
4. **Débloquer le défi** : on regarde les séances des 60 derniers jours. Il faut au moins 6 exercices sur 10 à 85 % ou plus de leur objectif, et une préparation moyenne d'au moins 75 %.
5. **Faire le défi** :
   - on appuie sur « Lancer le défi » ;
   - on coche chaque exercice réussi, c'est-à-dire avec l'objectif atteint sur une série ;
   - une série enregistrée en séance qui atteint l'objectif coche l'exercice automatiquement (on peut la décocher) ;
   - le bouton « Démarrer une séance avec les exos restants » prépare la séance.
6. **Valider** : avec **8 exercices réussis ou plus sur 10**, on passe au rang du dessus. En dessous, le défi est raté et on peut le retenter 3 jours plus tard. Au bout de 14 jours, le défi est jugé automatiquement.

**Poids de corps** : `charge = x × PDC_effectif`, avec `PDC_effectif = 75 × (PDC/75)^0.67`, arrondi à 0,5 kg. C'est une correction de type Wilks/DOTS. Pour revenir à un multiple pur du poids de corps, mettre `BW_SCALING_EXP: 1`. Les objectifs sont figés au lancement du défi.

## Où c'est dans l'appli
- Touchez votre emblème de rang : la fiche du rang s'ouvre, avec le bouton **⚔️ Défi de rang**, qui mène à la page du défi.
- Dans Profil › Rangs, la carte « Défi de rang » ouvre la même page et indique quels groupes musculaires sont classés.
- Dans Profil › Rangs, la carte « Barème des défis » liste les 10 objectifs de chaque défi pour votre poids.

## Valeurs par défaut (`RANK_SETTINGS`)

| Paramètre | Défaut | Rôle |
|---|---|---|
| `MIN_DISTINCT_EXERCISES` | 3 (mollets : 2) | exercices différents pour classer un groupe |
| `MIN_SESSIONS_PER_EXERCISE` | 3 | séances par exercice |
| `MIN_RANKED_MUSCLES` | 3 | groupes classés pour obtenir un rang |
| `BW_SCALING_EXP` | 0.67 | correction du poids de corps (1 = multiple pur) |
| `RECENT_DAYS` | 60 | fenêtre des perfs récentes |
| `SLOT_READY` | 0.85 | seuil « exercice prêt » |
| `MIN_READY_SLOTS` | 6 | exercices prêts nécessaires pour débloquer |
| `MIN_AVG_READINESS` | 0.75 | préparation moyenne minimale |
| `PASS_MIN` | 8 | exercices réussis pour monter |
| `ATTEMPT_DAYS` | 14 | durée maximale d'un défi |
| `RETRY_COOLDOWN_DAYS` | 3 | délai avant de retenter |
| `AUTO_DETECT` | true | cocher automatiquement depuis les séances |

**Calibrage** : le niveau Challenger de chaque exercice correspond au niveau « élite » des standards de force usuels. Les autres rangs en sont des fractions : Argent 25 %, Or 35 %, Platine 46 %, Diamant 58 %, Maître 71 %, Grand Maître 85 %. Les objectifs de gainage et de répétitions au poids du corps sont fixés à la main.

Pour afficher tous les défis pour un poids donné : `node scripts/bareme.mjs 78`.

## Structure des données

L'état du rang est stocké dans la clé `apex_ranks`, sur l'appareil, et synchronisé dans `apex_data` :

```js
{
  version: 3,
  tierIdx: 1,                 // rang atteint (0 = Bronze) ; « Non classé » tant que la condition n'est pas remplie
  rankedAt: 1764950000000,    // entrée en Bronze
  promotions: [{ tierIdx: 1, at, attemptId }],
  attempt: {                  // défi en cours, ou null
    id, toTier: 2, startedAt, expiresAt, bodyweight: 78,
    slots: [{ exKey: "bench_db", muscle: "pecs", kind: "load", reps: 10, x: 0.2, kg: 15.5, perHand: true }, ...],
    marks: { bench_db: true, row_db: false },   // cochés / décochés à la main
  },
  attempts: [{ id, toTier, startedAt, endedAt, result: "success" | "failed" | "abandoned", succeeded: 8, total: 10, done: [...] }],
  migration: { at, mode, legacy: { tier: "grandmaitre", label: "Grand Maître 2" } },
}
```

Les autres données ne changent pas : exercices dans la table `exercises`, séances dans `apex_history`, poids de corps dans `apex_profile.bodyweight`. La définition des défis est dans `CHALLENGES` de `config.js`. Le schéma serveur facultatif est dans `supabase/ranks.sql`.

## Fichiers

| Fichier | Contenu |
|---|---|
| `src/ranks/config.js` | rangs, réglages, les 7 défis (10 exercices chacun) |
| `src/ranks/engine.js` | logique : classement, déblocage, coche, validation 8/10, migration, synchronisation |
| `src/ranks/ChallengePage.jsx` | page « Défi de rang » |
| `src/ranks/RankChallenges.jsx` | carte dans Profil › Rangs |
| `src/ranks/engine.test.mjs` | tests (`npm test`) |
| `scripts/bareme.mjs` | barème complet en Markdown |
| `supabase/ranks.sql` | schéma serveur de référence (facultatif) |

## Migration
- **Ancien système** (rang calculé sur quelques perfs) : l'ancien rang est gardé pour mémoire, puis tout le monde repart de Bronze, ou de « Non classé » si la condition n'est pas remplie.
- **Version par muscle (v2)** : on reprend le rang le plus haut atteint.

## Limites
L'utilisateur coche lui-même les exercices réussis. Le système repose donc sur l'honnêteté, avec deux garde-fous : le défi ne se débloque que si les séances récentes sont proches des objectifs, et les séries enregistrées pendant le défi sont cochées automatiquement. Pour des classements publics fiables, il faudrait exiger une série enregistrée par exercice.

## Annexe — barème à 75 kg

### Défi Argent (Bronze → Argent)

| Muscle | Exercice | Objectif |
|---|---|---|
| pecs | Pompes | 10 reps au poids du corps |
| dos | Tirage vertical | 19 kg × 10 |
| epaules | Développé épaules haltères | 7,5 kg/main × 10 |
| biceps | Curl haltères | 7 kg/main × 10 |
| triceps | Extension triceps poulie | 12 kg × 12 |
| quads | Presse à cuisses | 60 kg × 10 |
| ischios | Leg curl assis | 13 kg × 12 |
| fessiers | Hip thrust | 45 kg × 10 |
| abdos | Gainage | 45 s |
| mollets | Mollets debout | 32 kg × 15 |

### Défi Or (Argent → Or)

| Muscle | Exercice | Objectif |
|---|---|---|
| pecs | Développé couché haltères | 15 kg/main × 10 |
| dos | Rowing haltère | 16,5 kg/main × 10 |
| epaules | Développé épaules haltères | 10,5 kg/main × 10 |
| biceps | Curl haltères | 9 kg/main × 10 |
| triceps | Extension triceps poulie | 16,5 kg × 12 |
| quads | Presse à cuisses | 82,5 kg × 10 |
| ischios | Leg curl assis | 18 kg × 12 |
| fessiers | Hip thrust | 64 kg × 10 |
| abdos | Gainage | 75 s |
| mollets | Mollets debout | 45 kg × 15 |

### Défi Platine (Or → Platine)

| Muscle | Exercice | Objectif |
|---|---|---|
| pecs | Développé couché | 50,5 kg × 8 |
| dos | Tractions | 6 reps au poids du corps |
| epaules | Développé militaire | 32 kg × 8 |
| biceps | Curl biceps barre | 22,5 kg × 8 |
| triceps | Dips | 8 reps au poids du corps |
| quads | Squat | 67,5 kg × 8 |
| ischios | Soulevé de terre roumain | 62 kg × 8 |
| fessiers | Hip thrust | 82,5 kg × 10 |
| abdos | Hanging Leg Raise | 8 reps au poids du corps |
| mollets | Mollets debout | 64 kg × 12 |

### Défi Diamant (Platine → Diamant)

| Muscle | Exercice | Objectif |
|---|---|---|
| pecs | Développé couché | 64 kg × 8 |
| dos | Rowing barre | 50,5 kg × 8 |
| epaules | Développé militaire | 39,5 kg × 8 |
| biceps | Curl biceps barre | 30 kg × 8 |
| triceps | Dips | 15 reps au poids du corps |
| quads | Squat | 86,5 kg × 8 |
| ischios | Soulevé de terre roumain | 79 kg × 8 |
| fessiers | Hip thrust | 105 kg × 10 |
| abdos | Hanging Leg Raise | 12 reps au poids du corps |
| mollets | Mollets debout | 82,5 kg × 12 |

### Défi Maître (Diamant → Maître)

| Muscle | Exercice | Objectif |
|---|---|---|
| pecs | Développé couché | 86,5 kg × 5 |
| dos | Tractions | PDC + 15 kg × 5 |
| epaules | Développé militaire | 52,5 kg × 5 |
| biceps | Curl biceps barre | 35,5 kg × 8 |
| triceps | Dips | PDC + 15 kg × 8 |
| quads | Squat | 112,5 kg × 5 |
| ischios | Soulevé de terre roumain | 105 kg × 5 |
| fessiers | Hip thrust | 127,5 kg × 10 |
| abdos | Hanging Leg Raise | 16 reps au poids du corps |
| mollets | Mollets debout | 97,5 kg × 12 |

### Défi Grand Maître (Maître → Grand Maître)

| Muscle | Exercice | Objectif |
|---|---|---|
| pecs | Développé couché | 101,5 kg × 5 |
| dos | Soulevé de terre | 150 kg × 5 |
| epaules | Développé militaire | 64 kg × 5 |
| biceps | Curl biceps barre | 43 kg × 8 |
| triceps | Dips | PDC + 26,5 kg × 8 |
| quads | Squat | 135 kg × 5 |
| ischios | Soulevé de terre roumain | 127,5 kg × 5 |
| fessiers | Hip thrust | 154 kg × 10 |
| abdos | Hanging Leg Raise | 20 reps au poids du corps |
| mollets | Mollets debout | 120 kg × 12 |

### Défi Challenger (Grand Maître → Challenger)

| Muscle | Exercice | Objectif |
|---|---|---|
| pecs | Développé couché | 120 kg × 5 |
| dos | Soulevé de terre | 176,5 kg × 5 |
| epaules | Développé militaire | 73 kg × 5 |
| biceps | Curl biceps barre | 50,5 kg × 8 |
| triceps | Dips | PDC + 37,5 kg × 8 |
| quads | Squat | 161,5 kg × 5 |
| ischios | Soulevé de terre roumain | 146,5 kg × 5 |
| fessiers | Hip thrust | 180 kg × 10 |
| abdos | Hanging Leg Raise | 25 reps au poids du corps |
| mollets | Mollets debout | 139 kg × 12 |

