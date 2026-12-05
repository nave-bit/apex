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
  /* --- Être classé ---
     Un muscle est « classé » quand on a fait au moins MIN_DISTINCT_EXERCISES exercices
     qui le travaillent, chacun sur MIN_SESSIONS_PER_EXERCISE séances (jours distincts).
     Sinon il s'affiche « Non classé ». Le rang global apparaît (Bronze) quand au moins
     MIN_RANKED_MUSCLES muscles sont classés. */
  MIN_DISTINCT_EXERCISES: 3,
  MIN_SESSIONS_PER_EXERCISE: 3,
  MIN_MUSCLE_SHARE: 0.3,          // part minimale du muscle dans l'exo (ex.muscles[m] ≥ 0.3)
  ELIGIBILITY_OVERRIDES: {        // exceptions par muscle
    mollets: { MIN_DISTINCT_EXERCISES: 2 },
  },
  MIN_RANKED_MUSCLES: 3,

  /* --- Rang global ---
     Un exercice compte pour le rang global s'il a été fait sur au moins
     EXERCISE_MIN_SESSIONS séances (évite une perf isolée). Son niveau est le rang
     de l'exercice (même calcul que l'emblème affiché sur l'exercice). */
  EXERCISE_MIN_SESSIONS: 2,

  /* --- Migration --- */
  // "recompute" : le rang est recalculé avec les nouvelles règles (recommandé)
  MIGRATION_MODE: "recompute",
};

/* --------------------- CONDITION DE CHAQUE RANG ------------------------ */
/* Nombre d'exercices AU NIVEAU du rang (ou au-dessus) pour obtenir ce rang global.
   Exemple : 15 exercices niveau Diamant (ou Maître, Grand Maître…) pour être Diamant.
   On ne peut pas sauter de rang : pour être Diamant il faut aussi remplir
   les conditions de Platine, Or et Argent (c'est automatique si les nombres
   ne baissent pas d'un rang au suivant). */
export const RANK_REQUIREMENTS = {
  argent: 5,
  or: 8,
  platine: 12,
  diamant: 15,
  maitre: 18,
  grandmaitre: 20,
  challenger: 22,
};
