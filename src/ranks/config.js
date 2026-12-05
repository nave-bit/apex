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
  /* --- Condition pour être classé dans un muscle (sinon « Non classé ») --- */
  MIN_DISTINCT_EXERCISES: 3,      // exercices différents qui travaillent le muscle
  MIN_SESSIONS_PER_EXERCISE: 3,   // séances (jours distincts) par exercice
  MIN_MUSCLE_SHARE: 0.3,          // part minimale du muscle dans l'exo (ex.muscles[m] ≥ 0.3)
  ELIGIBILITY_OVERRIDES: {        // exceptions par muscle (peu d'exercices disponibles)
    mollets: { MIN_DISTINCT_EXERCISES: 2 },
  },

  /* --- Poids de corps --- */
  // Les objectifs sont des multiples du poids de corps (x × PDC).
  // Correction allométrique : PDC_effectif = REF × (PDC / REF)^EXP.
  //   EXP = 1    -> multiple pur du poids de corps (avantage les légers)
  //   EXP = 0.67 -> standard scientifique (force ∝ masse^2/3, base des coefs Wilks/DOTS)
  BW_REF: 75,
  BW_SCALING_EXP: 0.67,
  BW_MIN: 35, BW_MAX: 200,
  LOAD_ROUNDING: 0.5,             // arrondi des charges cibles (kg)

  /* --- Déblocage du défi (preuve dans les séances normales) --- */
  RECENT_DAYS: 60,                // fenêtre des « performances récentes »
  SLOT_READY: 0.9,                // un exo est « prêt » si sa meilleure perf récente ≥ 90 % de l'objectif
  MIN_READY_SLOTS: 7,             // … sur au moins 7 des 10 exos du défi
  MIN_AVG_READINESS: 0.85,        // et préparation moyenne (10 exos, plafonnée à 100 %) ≥ 85 %

  /* --- Déroulement du défi --- */
  ATTEMPT_DAYS: 14,               // durée d'une tentative ; les 10 exos doivent être validés dedans
  RETRY_COOLDOWN_DAYS: 3,         // délai avant de retenter après un échec ou un abandon
  MIN_DAYS_BETWEEN_PROMOTIONS: 0, // délai minimal entre deux montées (0 = aucun)
  VALIDATION: "strict",           // "strict" : charge ≥ cible ET reps ≥ cible sur UNE série
                                  // "e1rm"   : 1RM estimé de la série ≥ 1RM estimé de la cible

  /* --- Migration depuis l'ancien système --- */
  // "recompute" : tout le monde repart de Bronze, affiché « Non classé » tant que la
  //               condition minimale n'est pas remplie (recommandé)
  // "bronze"    : les muscles qui avaient un rang sont classés Bronze d'office
  MIGRATION_MODE: "recompute",
};

/* ------------------------- DÉFIS DE PASSAGE ---------------------------- */
/* 10 exercices par muscle. Chaque valeur en tableau a 7 cases : l'objectif pour
   passer vers Argent, Or, Platine, Diamant, Maître, Grand Maître, Challenger.
   Une valeur unique s'applique à tous les rangs.
     reps : répétitions minimales sur une série
     x    : charge en multiple du poids de corps
            - exo chargé : charge sur la barre/machine (par main si haltères)
            - exo au poids du corps : LEST ajouté (0 = poids du corps seul)
            - absent : répétitions au poids du corps uniquement
     secs : durée minimale (exos chronométrés)
   Les clés `ex` sont celles de la table Supabase `exercises`.
   Pour remplacer un exercice : changer `ex` et recalibrer ses valeurs. */
export const CHALLENGES = {
  pecs: [
    { ex: "bench", reps: 5, x: [0.575, 0.725, 0.9, 1.05, 1.2, 1.4, 1.6] }, // Développé couché — charge
    { ex: "incline", reps: 5, x: [0.475, 0.6, 0.75, 0.875, 1.0, 1.15, 1.35] }, // Développé incliné — charge
    { ex: "bench_db", reps: 8, x: [0.22, 0.28, 0.35, 0.4, 0.475, 0.55, 0.625] }, // Développé couché haltères — charge / main
    { ex: "incline_db", reps: 8, x: [0.19, 0.25, 0.3, 0.35, 0.425, 0.475, 0.525] }, // Développé incliné haltères — charge / main
    { ex: "db_decline_barbell_bench_press", reps: 5, x: [0.575, 0.75, 0.9, 1.05, 1.25, 1.45, 1.65] }, // Decline Barbell Bench Press — charge
    { ex: "fly", reps: 10, x: [0.13, 0.17, 0.2, 0.24, 0.28, 0.325, 0.35] }, // Écarté — charge / main
    { ex: "db_butterfly", reps: 12, x: [0.325, 0.425, 0.525, 0.625, 0.725, 0.825, 0.925] }, // Butterfly — charge
    { ex: "db_machine_bench_press", reps: 8, x: [0.475, 0.625, 0.75, 0.875, 1.05, 1.2, 1.35] }, // Machine Bench Press — charge
    { ex: "pushup", reps: [12, 20, 30, 40, 50, 60, 75] }, // Pompes — reps au PDC
    { ex: "dips", reps: [5, 10, 15, 8, 8, 8, 8], x: [0, 0, 0, 0.15, 0.3, 0.45, 0.6] }, // Dips — PDC + lest
  ],
  dos: [
    { ex: "deadlift", reps: 5, x: [0.85, 1.1, 1.3, 1.55, 1.8, 2.05, 2.35] }, // Soulevé de terre — charge
    { ex: "row", reps: 8, x: [0.425, 0.55, 0.675, 0.775, 0.9, 1.05, 1.2] }, // Rowing barre — charge
    { ex: "row_db", reps: 8, x: [0.24, 0.3, 0.375, 0.45, 0.525, 0.6, 0.675] }, // Rowing haltère — charge / main
    { ex: "latpull", reps: 8, x: [0.375, 0.5, 0.6, 0.7, 0.825, 0.95, 1.05] }, // Tirage vertical — charge
    { ex: "row_cable", reps: 10, x: [0.375, 0.475, 0.6, 0.7, 0.8, 0.925, 1.05] }, // Tirage horizontal — charge
    { ex: "pullup", reps: [3, 6, 10, 5, 5, 5, 5], x: [0, 0, 0, 0.15, 0.3, 0.45, 0.65] }, // Tractions — PDC + lest
    { ex: "chinup", reps: [4, 7, 11, 5, 5, 5, 5], x: [0, 0, 0, 0.2, 0.35, 0.5, 0.7] }, // Tractions supination — PDC + lest
    { ex: "db_rack_pulls", reps: 5, x: [0.925, 1.2, 1.45, 1.7, 2.0, 2.25, 2.55] }, // Rack Pulls — charge
    { ex: "facepull", reps: 12, x: [0.15, 0.2, 0.24, 0.28, 0.325, 0.375, 0.425] }, // Face pull — charge
    { ex: "fr_tirage_corde_bras_tendus", reps: 12, x: [0.21, 0.26, 0.325, 0.375, 0.45, 0.5, 0.575] }, // Tirage Corde Bras Tendus — charge
  ],
  epaules: [
    { ex: "ohp", reps: 5, x: [0.35, 0.45, 0.55, 0.65, 0.75, 0.875, 0.975] }, // Développé militaire — charge
    { ex: "ohp_db", reps: 8, x: [0.15, 0.19, 0.23, 0.27, 0.325, 0.35, 0.4] }, // Développé épaules haltères — charge / main
    { ex: "latraise", reps: 12, x: [0.08, 0.1, 0.12, 0.14, 0.16, 0.19, 0.21] }, // Élévations latérales — charge / main
    { ex: "reardelt", reps: 12, x: [0.07, 0.09, 0.11, 0.13, 0.15, 0.18, 0.2] }, // Oiseau (arrière d'épaule) — charge / main
    { ex: "shrug", reps: 10, x: [0.6, 0.75, 0.925, 1.1, 1.25, 1.45, 1.65] }, // Shrugs (trapèzes) — charge
    { ex: "db_arnold_dumbbell_press", reps: 8, x: [0.13, 0.17, 0.2, 0.24, 0.28, 0.325, 0.375] }, // Arnold Dumbbell Press — charge / main
    { ex: "fr_elevation_frontale_halte", reps: 12, x: [0.08, 0.1, 0.12, 0.14, 0.16, 0.19, 0.21] }, // Élévation Frontale (Haltère) — charge / main
    { ex: "db_upright_barbell_row", reps: 10, x: [0.26, 0.325, 0.4, 0.475, 0.55, 0.625, 0.7] }, // Upright Barbell Row — charge
    { ex: "db_push_press", reps: 5, x: [0.425, 0.55, 0.675, 0.8, 0.925, 1.05, 1.2] }, // Push Press — charge
    { ex: "db_cable_seated_lateral_raise", reps: 12, x: [0.08, 0.1, 0.12, 0.14, 0.16, 0.19, 0.21] }, // Cable Seated Lateral Raise — charge
  ],
  biceps: [
    { ex: "curl", reps: 8, x: [0.24, 0.3, 0.375, 0.45, 0.525, 0.6, 0.675] }, // Curl biceps barre — charge
    { ex: "curl_db", reps: 8, x: [0.13, 0.17, 0.2, 0.24, 0.28, 0.325, 0.375] }, // Curl haltères — charge / main
    { ex: "hammer", reps: 8, x: [0.15, 0.19, 0.23, 0.27, 0.325, 0.35, 0.4] }, // Curl marteau — charge / main
    { ex: "preacher", reps: 8, x: [0.2, 0.26, 0.325, 0.375, 0.45, 0.5, 0.575] }, // Curl pupitre — charge
    { ex: "db_ez_bar_curl", reps: 8, x: [0.24, 0.3, 0.375, 0.45, 0.525, 0.6, 0.675] }, // EZ-Bar Curl — charge
    { ex: "db_concentration_curls", reps: 10, x: [0.11, 0.14, 0.17, 0.2, 0.23, 0.26, 0.3] }, // Concentration Curls — charge / main
    { ex: "db_incline_dumbbell_curl", reps: 10, x: [0.1, 0.13, 0.16, 0.19, 0.22, 0.25, 0.29] }, // Incline Dumbbell Curl — charge / main
    { ex: "fr_curl_biceps_poulie", reps: 10, x: [0.22, 0.28, 0.325, 0.4, 0.45, 0.525, 0.6] }, // Curl Biceps (Poulie) — charge
    { ex: "db_drag_curl", reps: 8, x: [0.21, 0.27, 0.325, 0.4, 0.45, 0.525, 0.6] }, // Drag Curl — charge
    { ex: "chinup", reps: [4, 7, 11, 5, 5, 5, 5], x: [0, 0, 0, 0.2, 0.35, 0.5, 0.7] }, // Tractions supination — PDC + lest
  ],
  triceps: [
    { ex: "dips", reps: [5, 10, 15, 8, 8, 8, 8], x: [0, 0, 0, 0.15, 0.3, 0.45, 0.6] }, // Dips — PDC + lest
    { ex: "triext", reps: 10, x: [0.24, 0.3, 0.375, 0.45, 0.525, 0.6, 0.675] }, // Extension triceps poulie — charge
    { ex: "skullcrusher", reps: 8, x: [0.24, 0.3, 0.375, 0.45, 0.525, 0.6, 0.675] }, // Barre au front — charge
    { ex: "overhead_tri", reps: 10, x: [0.18, 0.22, 0.27, 0.325, 0.375, 0.425, 0.5] }, // Extension nuque — charge
    { ex: "db_close_grip_barbell_bench_press", reps: 5, x: [0.5, 0.625, 0.775, 0.9, 1.05, 1.2, 1.35] }, // Close-Grip Barbell Bench Press — charge
    { ex: "db_jm_press", reps: 8, x: [0.35, 0.45, 0.55, 0.65, 0.75, 0.875, 0.975] }, // JM Press — charge
    { ex: "db_cable_rope_overhead_triceps_extens", reps: 12, x: [0.17, 0.21, 0.26, 0.3, 0.35, 0.4, 0.475] }, // Cable Rope Overhead Triceps Extension — charge
    { ex: "db_dumbbell_one_arm_triceps_extension", reps: 10, x: [0.07, 0.09, 0.11, 0.13, 0.16, 0.18, 0.2] }, // Dumbbell One-Arm Triceps Extension — charge / main
    { ex: "db_push_ups_close_triceps_position", reps: [8, 15, 22, 30, 38, 46, 55] }, // Push-Ups - Close Triceps Position — reps au PDC
    { ex: "db_machine_triceps_extension", reps: 10, x: [0.27, 0.35, 0.425, 0.5, 0.575, 0.65, 0.75] }, // Machine Triceps Extension — charge
  ],
  quads: [
    { ex: "squat", reps: 5, x: [0.775, 0.975, 1.2, 1.4, 1.65, 1.9, 2.15] }, // Squat — charge
    { ex: "frontsquat", reps: 5, x: [0.625, 0.8, 0.95, 1.15, 1.3, 1.5, 1.7] }, // Squat avant — charge
    { ex: "legpress", reps: 10, x: [1.15, 1.45, 1.75, 2.1, 2.45, 2.75, 3.15] }, // Presse à cuisses — charge
    { ex: "hacksquat", reps: 8, x: [0.75, 0.95, 1.15, 1.35, 1.6, 1.8, 2.05] }, // Hack squat — charge
    { ex: "legext", reps: 12, x: [0.325, 0.4, 0.5, 0.6, 0.7, 0.775, 0.9] }, // Leg extension — charge
    { ex: "lunge", reps: 8, x: [0.2, 0.26, 0.325, 0.375, 0.45, 0.5, 0.575] }, // Fentes — charge / main
    { ex: "db_goblet_squat", reps: 10, x: [0.26, 0.325, 0.4, 0.475, 0.55, 0.625, 0.7] }, // Goblet Squat — charge
    { ex: "db_dumbbell_step_ups", reps: 8, x: [0.18, 0.23, 0.27, 0.325, 0.375, 0.425, 0.5] }, // Dumbbell Step Ups — charge / main
    { ex: "db_barbell_walking_lunge", reps: 8, x: [0.4, 0.5, 0.625, 0.725, 0.85, 0.975, 1.1] }, // Barbell Walking Lunge — charge
    { ex: "db_box_squat", reps: 5, x: [0.775, 0.975, 1.2, 1.4, 1.65, 1.9, 2.15] }, // Box Squat — charge
  ],
  ischios: [
    { ex: "rdl", reps: 5, x: [0.7, 0.9, 1.1, 1.3, 1.5, 1.75, 1.95] }, // Soulevé de terre roumain — charge
    { ex: "legcurl", reps: 10, x: [0.23, 0.29, 0.35, 0.425, 0.5, 0.55, 0.65] }, // Leg curl allongé — charge
    { ex: "legcurl_seated", reps: 10, x: [0.26, 0.325, 0.4, 0.475, 0.55, 0.625, 0.7] }, // Leg curl assis — charge
    { ex: "db_good_morning", reps: 8, x: [0.425, 0.55, 0.675, 0.775, 0.9, 1.05, 1.2] }, // Good Morning — charge
    { ex: "db_stiff_legged_barbell_deadlift", reps: 5, x: [0.675, 0.875, 1.05, 1.25, 1.45, 1.65, 1.9] }, // Stiff-Legged Barbell Deadlift — charge
    { ex: "db_stiff_legged_dumbbell_deadlift", reps: 8, x: [0.27, 0.35, 0.425, 0.5, 0.575, 0.65, 0.75] }, // Stiff-Legged Dumbbell Deadlift — charge / main
    { ex: "db_standing_leg_curl", reps: 10, x: [0.11, 0.14, 0.18, 0.21, 0.24, 0.28, 0.325] }, // Standing Leg Curl — charge
    { ex: "db_sumo_deadlift", reps: 5, x: [0.9, 1.15, 1.4, 1.65, 1.9, 2.2, 2.5] }, // Sumo Deadlift — charge
    { ex: "db_natural_glute_ham_raise", reps: [1, 2, 4, 6, 8, 11, 15] }, // Natural Glute Ham Raise — reps au PDC
    { ex: "db_reverse_hyperextension", reps: 10, x: [0.325, 0.425, 0.5, 0.6, 0.7, 0.8, 0.9] }, // Reverse Hyperextension — charge
  ],
  fessiers: [
    { ex: "hipthrust", reps: 8, x: [0.9, 1.15, 1.4, 1.65, 1.95, 2.2, 2.55] }, // Hip thrust — charge
    { ex: "gluteridge", reps: 10, x: [0.7, 0.9, 1.1, 1.3, 1.5, 1.7, 1.95] }, // Glute bridge — charge
    { ex: "abduction", reps: 15, x: [0.375, 0.5, 0.6, 0.7, 0.825, 0.95, 1.05] }, // Abduction (machine) — charge
    { ex: "db_pull_through", reps: 12, x: [0.28, 0.35, 0.45, 0.525, 0.6, 0.7, 0.775] }, // Pull Through — charge
    { ex: "db_one_legged_cable_kickback", reps: 12, x: [0.13, 0.16, 0.2, 0.24, 0.28, 0.325, 0.35] }, // One-Legged Cable Kickback — charge
    { ex: "db_single_leg_glute_bridge", reps: [10, 15, 20, 25, 30, 40, 50] }, // Single Leg Glute Bridge — reps au PDC
    { ex: "lunge", reps: 8, x: [0.2, 0.26, 0.325, 0.375, 0.45, 0.5, 0.575] }, // Fentes — charge / main
    { ex: "db_sumo_deadlift", reps: 5, x: [0.9, 1.15, 1.4, 1.65, 1.9, 2.2, 2.5] }, // Sumo Deadlift — charge
    { ex: "db_dumbbell_step_ups", reps: 8, x: [0.18, 0.23, 0.27, 0.325, 0.375, 0.425, 0.5] }, // Dumbbell Step Ups — charge / main
    { ex: "fr_adduction_hanche", reps: 15, x: [0.3, 0.4, 0.475, 0.575, 0.675, 0.775, 0.875] }, // Adduction Hanche — charge
  ],
  abdos: [
    { ex: "plank", secs: [60, 90, 120, 150, 180, 240, 300] }, // Gainage — temps
    { ex: "legraise", reps: [8, 12, 16, 20, 25, 30, 40] }, // Relevés de jambes — reps au PDC
    { ex: "db_hanging_leg_raise", reps: [3, 6, 9, 12, 15, 20, 25] }, // Hanging Leg Raise — reps au PDC
    { ex: "crunch", reps: 15, x: [0.26, 0.325, 0.4, 0.475, 0.575, 0.65, 0.725] }, // Crunch — charge
    { ex: "db_cable_crunch", reps: 15, x: [0.3, 0.4, 0.475, 0.575, 0.675, 0.775, 0.875] }, // Cable Crunch — charge
    { ex: "db_ab_roller", reps: [5, 10, 15, 20, 25, 30, 40] }, // Ab Roller — reps au PDC
    { ex: "db_ab_crunch_machine", reps: 12, x: [0.325, 0.425, 0.525, 0.625, 0.725, 0.825, 0.925] }, // Ab Crunch Machine — charge
    { ex: "db_decline_crunch", reps: [10, 15, 20, 30, 40, 50, 60] }, // Decline Crunch — reps au PDC
    { ex: "db_pallof_press", reps: 12, x: [0.14, 0.18, 0.22, 0.26, 0.3, 0.35, 0.4] }, // Pallof Press — charge
    { ex: "db_jackknife_sit_up", reps: [8, 12, 16, 20, 25, 30, 40] }, // Jackknife Sit-Up — reps au PDC
  ],
  mollets: [
    { ex: "calf", reps: 12, x: [0.675, 0.85, 1.05, 1.25, 1.45, 1.65, 1.85] }, // Mollets debout — charge
    { ex: "calf_seated", reps: 15, x: [0.4, 0.525, 0.625, 0.75, 0.875, 1.0, 1.15] }, // Mollets assis — charge
    { ex: "calf_lecalfgpress", reps: 15, x: [0.875, 1.1, 1.35, 1.6, 1.85, 2.1, 2.4] }, // Mollets à la presse — charge
    { ex: "db_donkey_calf_raises", reps: 15, x: [0.525, 0.675, 0.825, 0.975, 1.15, 1.3, 1.45] }, // Donkey Calf Raises — charge
    { ex: "db_smith_machine_calf_raise", reps: 12, x: [0.675, 0.85, 1.05, 1.25, 1.45, 1.65, 1.85] }, // Smith Machine Calf Raise — charge
    { ex: "db_standing_dumbbell_calf_raise", reps: 15, x: [0.15, 0.19, 0.23, 0.27, 0.325, 0.375, 0.425] }, // Standing Dumbbell Calf Raise — charge / main
    { ex: "db_dumbbell_seated_one_leg_calf_raise", reps: 15, x: [0.18, 0.23, 0.28, 0.325, 0.375, 0.45, 0.5] }, // Dumbbell Seated One-Leg Calf Raise — charge / main
    { ex: "db_rocking_standing_calf_raise", reps: 12, x: [0.575, 0.725, 0.875, 1.05, 1.2, 1.4, 1.55] }, // Rocking Standing Calf Raise — charge
    { ex: "db_standing_barbell_calf_raise", reps: 12, x: [0.625, 0.8, 0.95, 1.15, 1.3, 1.5, 1.7] }, // Standing Barbell Calf Raise — charge
    { ex: "db_calf_raise_on_a_dumbbell", reps: [15, 20, 25, 30, 35, 40, 50] }, // Calf Raise On A Dumbbell — reps au PDC
  ],
};
