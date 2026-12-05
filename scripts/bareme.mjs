/* Affiche les conditions du rang global.
   Usage : node scripts/bareme.mjs */
import { TIERS, RANK_REQUIREMENTS, RANK_SETTINGS } from "../src/ranks/config.js";
console.log("# Conditions du rang global\n");
console.log(`Un exercice compte s'il a été fait sur au moins ${RANK_SETTINGS.EXERCISE_MIN_SESSIONS} séances.\n`);
console.log("| Rang | Exercices nécessaires au niveau du rang (ou plus) |\n|---|---|");
console.log(`| ${TIERS[0].label} | être classé (${RANK_SETTINGS.MIN_RANKED_MUSCLES} groupes musculaires classés) |`);
TIERS.slice(1).forEach((t) => console.log(`| ${t.label} | ${RANK_REQUIREMENTS[t.key]} |`));
