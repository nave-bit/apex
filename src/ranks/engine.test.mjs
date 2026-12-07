/* Tests du moteur de rangs : `npm test` (Vitest) */
import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sessionCounts, eligibility, globalRank, globalScore, createRanksState, migrateRanks, recordRank, mergeRanks } from "./engine.js";
import { TIERS, RANK_REQUIREMENTS } from "./config.js";

const rows = JSON.parse(readFileSync(new URL("../../public/exercices.json", import.meta.url)));
const EX = Object.fromEntries(rows.map((r) => [r.key, { key: r.key, name: r.name, primary: r.muscle,
  muscles: Object.keys(r.muscles || {}).length ? r.muscles : { [r.muscle]: 1 } }]));
const DAY = 864e5, T0 = Date.UTC(2026, 0, 1);
const ctx = { exercises: EX, now: T0 + 100 * DAY };
const ses = (day, keys) => ({ id: `s${day}`, date: new Date(T0 + day * DAY).toISOString(), exercises: keys.map((k) => ({ key: k, sets: [{ weight: 20, reps: 8 }] })) });
// 30 exercices réels, chacun fait sur 3 séances
const KEYS = rows.filter((r) => !r.extended).slice(0, 30).map((r) => r.key);
const H = [ses(10, KEYS), ses(20, KEYS), ses(30, KEYS)];
const C = sessionCounts(H);
const lv = (n, tierIdx) => KEYS.slice(0, n).map((k, i) => ({ exKey: k, name: k, tierIdx, score: (tierIdx + 0.5) / 8 - i * 1e-4 }));

test("config : 7 conditions qui ne baissent pas", () => {
  const v = TIERS.slice(1).map((t) => RANK_REQUIREMENTS[t.key]);
  assert.equal(v.length, 7);
  for (let i = 1; i < v.length; i++) assert.ok(v[i] >= v[i - 1]);
  assert.equal(RANK_REQUIREMENTS.diamant, 15);
});

test("peu de séances -> Non classé", () => {
  const h = [ses(1, ["bench"])];
  const g = globalRank([{ exKey: "bench", tierIdx: 6, score: 0.8 }], sessionCounts(h), ctx);
  assert.equal(g.ranked, false);
  assert.equal(globalScore(g), 0);
});

test("15 exos niveau Diamant -> Diamant ; 14 -> Platine", () => {
  assert.ok(eligibility(C, ctx).ok);
  let g = globalRank(lv(15, 4), C, ctx);
  assert.equal(g.tier.key, "diamant");
  assert.equal(g.next.tier.key, "maitre");
  assert.equal(g.next.missing, 18); // il faut 18 exos niveau Maître
  g = globalRank(lv(14, 4), C, ctx);
  assert.equal(g.tier.key, "platine");
  assert.equal(g.next.missing, 1);
});

test("pas de saut : 22 exos Challenger donnent bien Challenger, mais 4 exos Challenger seuls = Bronze", () => {
  assert.equal(globalRank(lv(22, 7), C, ctx).tier.key, "challenger");
  assert.equal(globalRank(lv(4, 7), C, ctx).tier.key, "bronze");
});

test("un exercice fait sur une seule séance ne compte pas", () => {
  const h = [...H, ses(40, ["db_butterfly"])];
  const levels = [...lv(4, 1), { exKey: "db_butterfly", tierIdx: 1, score: 0.2 }];
  const g = globalRank(levels, sessionCounts(h), ctx);
  assert.equal(g.tier.key, "bronze");
  assert.equal(g.next.pending.length, 1);
});

test("dates des rangs, migration v3 -> v4, fusion", () => {
  let st = migrateRanks({ version: 3, rankedAt: T0, promotions: [{ tierIdx: 1, at: T0 + DAY }] }, null, ctx);
  assert.equal(st.version, 4); assert.ok(st.dates.argent);
  st = recordRank(st, 3, ctx);
  assert.ok(st.dates.platine); assert.equal(st.maxIdx, 3);
  assert.equal(recordRank(st, 2, ctx), st);
  assert.equal(mergeRanks(st, createRanksState()).maxIdx, 3);
});
