// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { TIERS as RANK_TIERS } from "../ranks/config.js";

/* =========================================================================
   APEX v3 — Liftoff-like physique tracker
   Profil 1er lancement • Rangs recalibrés (plus durs) • XP/Level + décroissance
   Séances préconstruites • Liens YouTube • Cardio (MET, façon Strava)
   Mollets & exos corrigés • Courbes de progression
   ========================================================================= */

/* ----------------------------- TIERS ---------------------------------- */
/* 8 rangs × 3 sous-niveaux (Bronze → Challenger). Source unique : src/ranks/config.js.
   Rang global : nombre d'exercices au niveau de chaque rang (src/ranks/engine.js).
   Rang par muscle : calculé à partir des perfs (muscleScoresFrom), « Non classé » sans assez de séances ;
   les sous-niveaux 1→3 affichent la progression vers le rang suivant. */
export const TIERS = RANK_TIERS;
export function scoreToRank(score) {
  const s = Math.max(0, Math.min(0.9999, score));
  const perTier = 1 / TIERS.length;
  const tierIdx = Math.floor(s / perTier);
  const within = (s - tierIdx * perTier) / perTier;
  // Paliers : on entre dans un rang au niveau 1 (le plus faible) et on grimpe
  // jusqu'au niveau 3 (le plus fort) avant de passer au rang supérieur.
  const sub = 1 + Math.floor(within * 3);
  return { tier: TIERS[tierIdx], sub: Math.max(1, Math.min(3, sub)), within, tierIdx };
}
