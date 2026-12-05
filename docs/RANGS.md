# Rangs — rang global et rangs par muscle

Pour régler une valeur, modifiez `src/ranks/config.js` : la logique et les écrans ne contiennent aucune valeur en dur.

## Deux classements indépendants

### Rang par muscle
- Il est calculé comme avant : c'est la moyenne pondérée des niveaux des exercices qui travaillent le muscle.
- Il ne dépend pas du rang global.
- Un muscle reste **« Non classé »** tant que vous n'avez pas fait au moins **3 exercices différents** qui le travaillent, chacun sur **3 séances**. Pour les mollets, 2 exercices suffisent.

### Rang global (bloqué)
- Chaque exercice a un niveau : c'est l'emblème affiché sur l'exercice, calculé à partir du record et du poids de corps.
- Pour obtenir un rang global, il faut **un nombre d'exercices au niveau de ce rang, ou au-dessus**. Par exemple, il faut **15 exercices niveau Diamant pour être Diamant**.
- On monte rang par rang : le rang global est le plus haut rang dont la condition est remplie, ainsi que celles de tous les rangs en dessous.
- Un exercice ne compte que s'il a été fait sur au moins **2 séances**. Une performance isolée ne suffit donc pas.
- Le rang global apparaît en Bronze quand au moins **3 groupes musculaires** sont classés. Avant cela, il s'affiche « Non classé ».
- Il n'y a pas de défi à lancer : le rang se débloque tout seul quand la condition est remplie.

## Où c'est dans l'appli
- **Toucher l'emblème de rang** : la fiche du rang s'ouvre. Le bouton **📈 Progression du rang** affiche :
  - le compteur, par exemple « 8 / 15 exercices niveau Diamant » ;
  - les exercices déjà au niveau ;
  - les plus proches, avec le 1RM à atteindre ;
  - ceux qui ne comptent pas encore (une seule séance) ;
  - les conditions de chaque rang.
- **Exos › Catalogue** : une ligne « Mes exercices par rang » permet de filtrer ses exercices par rang (Bronze, Argent, Or, Platine…), avec le nombre d'exercices pour chaque rang. On peut en sélectionner plusieurs.
- **Profil › Rangs** : la carte « Rang global » montre la progression, ainsi que le rang de chaque muscle.

## Valeurs par défaut

| Rang | Exercices au niveau du rang (ou plus) |
|---|---|
| Bronze | être classé (3 groupes musculaires classés) |
| Argent | 5 |
| Or | 8 |
| Platine | 12 |
| Diamant | 15 |
| Maître | 18 |
| Grand Maître | 20 |
| Challenger | 22 |

| Réglage | Défaut | Rôle |
|---|---|---|
| `MIN_DISTINCT_EXERCISES` | 3 (mollets : 2) | exercices différents pour classer un muscle |
| `MIN_SESSIONS_PER_EXERCISE` | 3 | séances par exercice pour classer un muscle |
| `MIN_RANKED_MUSCLES` | 3 | muscles classés pour avoir un rang global |
| `EXERCISE_MIN_SESSIONS` | 2 | séances pour qu'un exercice compte dans le rang global |

Le niveau d'un exercice suit le calcul déjà présent dans l'appli : `elite_ratio` de la table `exercises`, corrigé par le poids de corps (`RANK_BW_EXP`). Pour voir les seuils d'un exercice, ouvrez Profil › Rangs › Barème des rangs.

## Structure des données
- **Records** : `apex_lifts`. **Séances** : `apex_history`. **Poids** : `apex_profile.bodyweight`. **Exercices** : table `exercises`. Rien de nouveau ici.
- **`apex_ranks`** (synchronisé dans `apex_data`) contient seulement la date du premier passage dans chaque rang et l'ancien rang, gardé pour mémoire :

```js
{ version: 4, dates: { bronze: "2026-12-05T…", argent: "…" }, maxIdx: 3,
  migration: { at, mode: "recompute", legacy: { tier: "grandmaitre", label: "Grand Maître 2" } } }
```

Le rang lui-même n'est pas stocké : il est recalculé à chaque fois. Il reflète donc toujours le niveau réel. Si le poids de corps augmente sans que les charges suivent, le rang peut baisser.

`supabase/ranks.sql` est facultatif : il crée les conditions et le rang publié côté serveur, et supprime les tables de la version « défis » si elles avaient été créées.

## Fichiers

| Fichier | Contenu |
|---|---|
| `src/ranks/config.js` | rangs, réglages, nombre d'exercices par rang |
| `src/ranks/engine.js` | logique : séances par exercice, classement des muscles, rang global, dates, migration |
| `src/ranks/RankProgressPage.jsx` | page « Progression du rang » et carte « Rang global » |
| `src/ranks/engine.test.mjs` | tests (`npm test`) |
| `src/App.jsx` | `computeRankState` (niveaux des exercices, rangs par muscle et rang global), filtre de rang dans Exos |

## Migration
Le rang est recalculé avec les nouvelles règles pour tout le monde. L'ancien rang (système à score) est gardé pour mémoire. Les dates de la version « défis » sont reprises.
