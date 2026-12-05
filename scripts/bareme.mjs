/* Affiche le barème complet des défis en Markdown.
   Usage : node scripts/bareme.mjs [poids_de_corps=75] [muscle] */
import { readFileSync } from "node:fs";
import { challengeFor, formatTarget, effectiveBw } from "../src/ranks/engine.js";
import { CHALLENGES, TIERS } from "../src/ranks/config.js";

const bw = Number(process.argv[2]) || 75;
const only = process.argv[3];
const rows = JSON.parse(readFileSync(new URL("../public/exercices.json", import.meta.url)));
const EX = Object.fromEntries(rows.map((r) => [r.key, { key: r.key, name: r.name, bw: r.bodyweight, perHand: r.per_hand, isTime: r.is_time }]));
const ctx = { exercises: EX, bodyweight: bw };

console.log(`# Barème des défis — ${bw} kg (poids effectif ${effectiveBw(bw).toFixed(1)} kg)\n`);
for (const m of Object.keys(CHALLENGES)) {
  if (only && m !== only) continue;
  const byTier = [1, 2, 3, 4, 5, 6, 7].map((t) => challengeFor(m, t, bw, ctx));
  console.log(`## ${m}\n`);
  console.log(`| Exercice | ${TIERS.slice(1).map((t) => t.label).join(" | ")} |`);
  console.log(`|---|${"---|".repeat(7)}`);
  byTier[0].forEach((s, i) => {
    const cells = byTier.map((l) => formatTarget(l[i]).replace(/ \(.*\)$/, ""));
    console.log(`| ${s.name} | ${cells.join(" | ")} |`);
  });
  console.log("");
}
