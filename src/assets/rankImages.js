// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { TIERS } from "../data/tiers.js";
import bronze1 from "./ranks/bronze-1.webp";
import bronze2 from "./ranks/bronze-2.webp";
import bronze3 from "./ranks/bronze-3.webp";
import argent1 from "./ranks/argent-1.webp";
import argent2 from "./ranks/argent-2.webp";
import argent3 from "./ranks/argent-3.webp";
import or1 from "./ranks/or-1.webp";
import or2 from "./ranks/or-2.webp";
import or3 from "./ranks/or-3.webp";
import emeraude1 from "./ranks/emeraude-1.webp";
import emeraude2 from "./ranks/emeraude-2.webp";
import emeraude3 from "./ranks/emeraude-3.webp";
import diamant1 from "./ranks/diamant-1.webp";
import diamant2 from "./ranks/diamant-2.webp";
import diamant3 from "./ranks/diamant-3.webp";
import elite1 from "./ranks/elite-1.webp";
import elite2 from "./ranks/elite-2.webp";
import elite3 from "./ranks/elite-3.webp";
import maitre1 from "./ranks/maitre-1.webp";
import maitre2 from "./ranks/maitre-2.webp";
import maitre3 from "./ranks/maitre-3.webp";
import grandmaitre1 from "./ranks/grandmaitre-1.webp";
import grandmaitre2 from "./ranks/grandmaitre-2.webp";
import grandmaitre3 from "./ranks/grandmaitre-3.webp";
import challenger1 from "./ranks/challenger-1.webp";
import challenger2 from "./ranks/challenger-2.webp";
import challenger3 from "./ranks/challenger-3.webp";

/* =======================================================================
   RankBadge — emblème de rang APEX : une image par rang ET par sous-niveau
   (Bronze 1 → Challenger 3). Mêmes props qu'avant (score, size…).
   ======================================================================= */
/* Emblèmes des 9 rangs × 3 sous-niveaux (fond détouré, WebP 200 px) : fichiers dans src/assets/ranks/.
   Vite les publie dans /assets/ avec un nom hashé (mis en cache par le service worker). */
const RANK_IMGS = {
  bronze: [bronze1, bronze2, bronze3],
  argent: [argent1, argent2, argent3],
  or: [or1, or2, or3],
  emeraude: [emeraude1, emeraude2, emeraude3],
  diamant: [diamant1, diamant2, diamant3],
  elite: [elite1, elite2, elite3],
  maitre: [maitre1, maitre2, maitre3],
  grandmaitre: [grandmaitre1, grandmaitre2, grandmaitre3],
  challenger: [challenger1, challenger2, challenger3],
};
/* Emblème d'un rang pour un sous-niveau (1, 2 ou 3). */
const TIER_IMG = Object.fromEntries(TIERS.map((t) => [t.key, t.img || t.key]));
export const rankImgFilter = (key) => TIERS.find((t) => t.key === key)?.imgFilter || "";
export const rankImg = (key, sub = 1) => { const l = RANK_IMGS[TIER_IMG[key] || key] || RANK_IMGS.bronze; return l[Math.max(1, Math.min(3, sub || 1)) - 1]; };
