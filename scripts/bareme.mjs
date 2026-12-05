/* Affiche le barème complet des défis en Markdown.
   Usage : node scripts/bareme.mjs [poids_de_corps=75] */
import { readFileSync } from "node:fs";
import { challengeFor, formatTarget, effectiveBw } from "../src/ranks/engine.js";
import { TIERS } from "../src/ranks/config.js";

const bw = Number(process.argv[2]) || 75;
const rows = JSON.parse(readFileSync(new URL("../public/exercices.json", import.meta.url)));
const EX = Object.fromEntries(rows.map((r) => [r.key, { key: r.key, name: r.name, bw: r.bodyweight, perHand: r.per_hand, isTime: r.is_time }]));
const ctx = { exercises: EX, bodyweight: bw };

console.log(`# Barème des défis — ${bw} kg (poids effectif ${effectiveBw(bw).toFixed(1)} kg)\n`);
for (let i = 1; i < TIERS.length; i++) {
  console.log(`## Défi ${TIERS[i].label} (${TIERS[i - 1].label} → ${TIERS[i].label})\n`);
  console.log("| Muscle | Exercice | Objectif |\n|---|---|---|");
  challengeFor(i, bw, ctx).forEach((t) => console.log(`| ${t.muscle} | ${t.name} | ${formatTarget(t)} |`));
  console.log("");
}
