/* =========================================================================
   APEX — Rangs par muscle : CONFIGURATION (toutes les valeurs ajustables)
   -------------------------------------------------------------------------
   Ce fichier ne contient QUE des données. La logique est dans engine.js.
   Pour recalibrer le système, on ne touche qu'ici.
   ========================================================================= */

/* ----------------------------- ÉCHELLE --------------------------------- */
/* Ordre fixe. Index 0 = rang de départ. On ne monte qu'un rang à la fois.
   `img` = jeu d'emblèmes utilisé (Platine réutilise les emblèmes Émeraude
   recolorés via `imgFilter` tant qu'un emblème dédié n'existe pas). */
export const TIERS = [
  { key: "bronze",      label: "Bronze",       color: "#a9682f", glow: "#e0913f",
    motto: "Le début du chemin. Chaque victoire te rend plus fort." },
  { key: "argent",      label: "Argent",       color: "#9ca3af", glow: "#dbe2ea",
    motto: "Tu apprends. Tu progresses. Tu te bats." },
  { key: "or",          label: "Or",           color: "#c9a227", glow: "#ffd24a",
    motto: "Ta régularité te fait monter. Continue." },
  { key: "platine",     label: "Platine",      color: "#4fa3b8", glow: "#9fe6f2", img: "emeraude",
    imgFilter: "saturate(.35) hue-rotate(35deg) brightness(1.15)",
    motto: "Solide et constant. Tu as quitté la masse." },
  { key: "diamant",     label: "Diamant",      color: "#2f6fd0", glow: "#7fb2ff",
    motto: "Ta précision te distingue. Tu fais partie des meilleurs." },
  { key: "maitre",      label: "Maître",       color: "#d62828", glow: "#ff5c5c",
    motto: "Ton nom inspire respect et crée l'admiration." },
  { key: "grandmaitre", label: "Grand Maître", color: "#8f1020", glow: "#ff3b4e",
    motto: "Une force rare. Tu es une légende de la salle." },
  { key: "challenger",  label: "Challenger",   color: "#d4a62a", glow: "#7fc4ff",
    motto: "Au sommet absolu. Inatteignable pour la plupart." },
];
export const TIER_INDEX = Object.fromEntries(TIERS.map((t, i) => [t.key, i]));

/* ----------------------------- RÉGLAGES -------------------------------- */
export const RANK_SETTINGS = {
  /* --- Être classé (rang global) ---
     Un muscle est « classé » quand on a fait au moins MIN_DISTINCT_EXERCISES exercices
     qui le travaillent, chacun sur MIN_SESSIONS_PER_EXERCISE séances (jours distincts).
     Le rang global apparaît (Bronze) quand au moins MIN_RANKED_MUSCLES muscles sont classés. */
  MIN_DISTINCT_EXERCISES: 3,
  MIN_SESSIONS_PER_EXERCISE: 3,
  MIN_MUSCLE_SHARE: 0.3,          // part minimale du muscle dans l'exo (ex.muscles[m] ≥ 0.3)
  ELIGIBILITY_OVERRIDES: {        // exceptions par muscle
    mollets: { MIN_DISTINCT_EXERCISES: 2 },
  },
  MIN_RANKED_MUSCLES: 3,

  /* --- Poids de corps ---
     Objectif = x × PDC_effectif, avec PDC_effectif = REF × (PDC / REF)^EXP.
       EXP = 1    -> multiple pur du poids de corps
       EXP = 0.67 -> correction allométrique (principe Wilks / DOTS) */
  BW_REF: 75,
  BW_SCALING_EXP: 0.67,
  BW_MIN: 35, BW_MAX: 200,
  LOAD_ROUNDING: 0.5,             // arrondi des charges cibles (kg)

  /* --- Déblocage du défi (preuve dans les séances normales) --- */
  RECENT_DAYS: 60,                // fenêtre des « performances récentes »
  SLOT_READY: 0.85,               // un exo est « prêt » si sa meilleure perf récente ≥ 85 % de l'objectif
  MIN_READY_SLOTS: 6,             // … sur au moins 6 des 10 exos du défi
  MIN_AVG_READINESS: 0.75,        // et préparation moyenne (plafonnée à 100 % par exo) ≥ 75 %

  /* --- Déroulement du défi --- */
  PASS_MIN: 8,                    // exercices réussis (sur 10) pour monter d'un rang
  ATTEMPT_DAYS: 14,               // durée max d'une tentative ; à l'échéance, le défi est jugé
  RETRY_COOLDOWN_DAYS: 3,         // délai avant de retenter après un échec ou un abandon
  AUTO_DETECT: true,              // coche automatiquement un exo si une série de séance atteint l'objectif

  /* --- Migration --- */
  // "recompute" : tout le monde repart de Bronze / Non classé (recommandé)
  // "bronze"    : ceux qui avaient un rang sont classés Bronze d'office
  MIGRATION_MODE: "recompute",
};

/* ------------------------- DÉFIS DE PASSAGE ---------------------------- */
/* UN défi par rang visé (le défi « argent » sert à passer de Bronze à Argent, etc.).
   Chaque défi = 10 exercices, un par groupe musculaire.
     muscle : groupe musculaire représenté (affichage)
     ex     : clé de l'exercice (table Supabase `exercises`)
     reps   : répétitions minimales sur une série
     x      : charge en multiple du poids de corps
              - exo chargé : charge sur la barre/machine (par main si haltères)
              - exo au poids du corps : LEST ajouté
              - absent : répétitions au poids du corps
     secs   : durée minimale (gainage)
   Calibrage : fractions du niveau « élite » de chaque exercice
   (Argent 25 %, Or 35 %, Platine 46 %, Diamant 58 %, Maître 71 %, Grand Maître 85 %, Challenger 100 %). */
export const CHALLENGES = {
  argent: [
    { muscle: "pecs", ex: "pushup", reps: 10 }, // Pompes
    { muscle: "dos", ex: "latpull", reps: 10, x: 0.25 }, // Tirage vertical
    { muscle: "epaules", ex: "ohp_db", reps: 10, x: 0.1 }, // Développé épaules haltères
    { muscle: "biceps", ex: "curl_db", reps: 10, x: 0.09 }, // Curl haltères
    { muscle: "triceps", ex: "triext", reps: 12, x: 0.16 }, // Extension triceps poulie
    { muscle: "quads", ex: "legpress", reps: 10, x: 0.8 }, // Presse à cuisses
    { muscle: "ischios", ex: "legcurl_seated", reps: 12, x: 0.17 }, // Leg curl assis
    { muscle: "fessiers", ex: "hipthrust", reps: 10, x: 0.6 }, // Hip thrust
    { muscle: "abdos", ex: "plank", secs: 45 }, // Gainage
    { muscle: "mollets", ex: "calf", reps: 15, x: 0.425 }, // Mollets debout
  ],
  or: [
    { muscle: "pecs", ex: "bench_db", reps: 10, x: 0.2 }, // Développé couché haltères
    { muscle: "dos", ex: "row_db", reps: 10, x: 0.22 }, // Rowing haltère
    { muscle: "epaules", ex: "ohp_db", reps: 10, x: 0.14 }, // Développé épaules haltères
    { muscle: "biceps", ex: "curl_db", reps: 10, x: 0.12 }, // Curl haltères
    { muscle: "triceps", ex: "triext", reps: 12, x: 0.22 }, // Extension triceps poulie
    { muscle: "quads", ex: "legpress", reps: 10, x: 1.1 }, // Presse à cuisses
    { muscle: "ischios", ex: "legcurl_seated", reps: 12, x: 0.24 }, // Leg curl assis
    { muscle: "fessiers", ex: "hipthrust", reps: 10, x: 0.85 }, // Hip thrust
    { muscle: "abdos", ex: "plank", secs: 75 }, // Gainage
    { muscle: "mollets", ex: "calf", reps: 15, x: 0.6 }, // Mollets debout
  ],
  platine: [
    { muscle: "pecs", ex: "bench", reps: 8, x: 0.675 }, // Développé couché
    { muscle: "dos", ex: "pullup", reps: 6 }, // Tractions
    { muscle: "epaules", ex: "ohp", reps: 8, x: 0.425 }, // Développé militaire
    { muscle: "biceps", ex: "curl", reps: 8, x: 0.3 }, // Curl biceps barre
    { muscle: "triceps", ex: "dips", reps: 8 }, // Dips
    { muscle: "quads", ex: "squat", reps: 8, x: 0.9 }, // Squat
    { muscle: "ischios", ex: "rdl", reps: 8, x: 0.825 }, // Soulevé de terre roumain
    { muscle: "fessiers", ex: "hipthrust", reps: 10, x: 1.1 }, // Hip thrust
    { muscle: "abdos", ex: "db_hanging_leg_raise", reps: 8 }, // Hanging Leg Raise
    { muscle: "mollets", ex: "calf", reps: 12, x: 0.85 }, // Mollets debout
  ],
  diamant: [
    { muscle: "pecs", ex: "bench", reps: 8, x: 0.85 }, // Développé couché
    { muscle: "dos", ex: "row", reps: 8, x: 0.675 }, // Rowing barre
    { muscle: "epaules", ex: "ohp", reps: 8, x: 0.525 }, // Développé militaire
    { muscle: "biceps", ex: "curl", reps: 8, x: 0.4 }, // Curl biceps barre
    { muscle: "triceps", ex: "dips", reps: 15 }, // Dips
    { muscle: "quads", ex: "squat", reps: 8, x: 1.15 }, // Squat
    { muscle: "ischios", ex: "rdl", reps: 8, x: 1.05 }, // Soulevé de terre roumain
    { muscle: "fessiers", ex: "hipthrust", reps: 10, x: 1.4 }, // Hip thrust
    { muscle: "abdos", ex: "db_hanging_leg_raise", reps: 12 }, // Hanging Leg Raise
    { muscle: "mollets", ex: "calf", reps: 12, x: 1.1 }, // Mollets debout
  ],
  maitre: [
    { muscle: "pecs", ex: "bench", reps: 5, x: 1.15 }, // Développé couché
    { muscle: "dos", ex: "pullup", reps: 5, x: 0.2 }, // Tractions
    { muscle: "epaules", ex: "ohp", reps: 5, x: 0.7 }, // Développé militaire
    { muscle: "biceps", ex: "curl", reps: 8, x: 0.475 }, // Curl biceps barre
    { muscle: "triceps", ex: "dips", reps: 8, x: 0.2 }, // Dips
    { muscle: "quads", ex: "squat", reps: 5, x: 1.5 }, // Squat
    { muscle: "ischios", ex: "rdl", reps: 5, x: 1.4 }, // Soulevé de terre roumain
    { muscle: "fessiers", ex: "hipthrust", reps: 10, x: 1.7 }, // Hip thrust
    { muscle: "abdos", ex: "db_hanging_leg_raise", reps: 16 }, // Hanging Leg Raise
    { muscle: "mollets", ex: "calf", reps: 12, x: 1.3 }, // Mollets debout
  ],
  grandmaitre: [
    { muscle: "pecs", ex: "bench", reps: 5, x: 1.35 }, // Développé couché
    { muscle: "dos", ex: "deadlift", reps: 5, x: 2.0 }, // Soulevé de terre
    { muscle: "epaules", ex: "ohp", reps: 5, x: 0.85 }, // Développé militaire
    { muscle: "biceps", ex: "curl", reps: 8, x: 0.575 }, // Curl biceps barre
    { muscle: "triceps", ex: "dips", reps: 8, x: 0.35 }, // Dips
    { muscle: "quads", ex: "squat", reps: 5, x: 1.8 }, // Squat
    { muscle: "ischios", ex: "rdl", reps: 5, x: 1.7 }, // Soulevé de terre roumain
    { muscle: "fessiers", ex: "hipthrust", reps: 10, x: 2.05 }, // Hip thrust
    { muscle: "abdos", ex: "db_hanging_leg_raise", reps: 20 }, // Hanging Leg Raise
    { muscle: "mollets", ex: "calf", reps: 12, x: 1.6 }, // Mollets debout
  ],
  challenger: [
    { muscle: "pecs", ex: "bench", reps: 5, x: 1.6 }, // Développé couché
    { muscle: "dos", ex: "deadlift", reps: 5, x: 2.35 }, // Soulevé de terre
    { muscle: "epaules", ex: "ohp", reps: 5, x: 0.975 }, // Développé militaire
    { muscle: "biceps", ex: "curl", reps: 8, x: 0.675 }, // Curl biceps barre
    { muscle: "triceps", ex: "dips", reps: 8, x: 0.5 }, // Dips
    { muscle: "quads", ex: "squat", reps: 5, x: 2.15 }, // Squat
    { muscle: "ischios", ex: "rdl", reps: 5, x: 1.95 }, // Soulevé de terre roumain
    { muscle: "fessiers", ex: "hipthrust", reps: 10, x: 2.4 }, // Hip thrust
    { muscle: "abdos", ex: "db_hanging_leg_raise", reps: 25 }, // Hanging Leg Raise
    { muscle: "mollets", ex: "calf", reps: 12, x: 1.85 }, // Mollets debout
  ],
};
