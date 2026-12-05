/* Tests du moteur de rang global : `npm test` */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createRanksState, migrateRanks, reconcileRanks, startChallenge, abandonChallenge, finishChallenge, markSlot,
  computeAllViews, challengeFor, setMeetsTarget, mergeRanks, effectiveBw, rankDates, MUSCLE_KEYS,
} from "./engine.js";
import { CHALLENGES, TIERS } from "./config.js";

const rows = JSON.parse(readFileSync(new URL("../../public/exercices.json", import.meta.url)));
const EX = Object.fromEntries(rows.map((r) => [r.key, {
  key: r.key, name: r.name, bw: r.bodyweight, perHand: r.per_hand, isTime: r.is_time, primary: r.muscle,
  muscles: Object.keys(r.muscles || {}).length ? r.muscles : { [r.muscle]: 1 },
}]));
const DAY = 864e5, T0 = Date.UTC(2026, 0, 1);
const ctx = (over = {}) => ({ exercises: EX, bodyweight: 78, now: T0 + 100 * DAY, ...over });
const ses = (day, exercises) => ({ id: `s${day}-${Math.random()}`, date: new Date(T0 + day * DAY).toISOString(), exercises });
const setFor = (t, f = 1) => t.kind === "reps" ? { weight: "", reps: Math.ceil(t.reps * f) } : t.kind === "time" ? { secs: Math.ceil(t.secs * f) }
  : { weight: Math.ceil(t.kg * f * 2) / 2, reps: t.reps };
/* 3 séances qui reprennent les exos d'un défi (=> 10 muscles classés si assez d'exos par muscle). */
function historyFor(toTier, f, startDay = 70, bw = 78) {
  const targets = challengeFor(toTier, bw, { exercises: EX });
  // 3 exos différents par muscle pour être classé : on ajoute 2 exos « de volume » par muscle
  const extra = { pecs: ["incline_db", "fly"], dos: ["row_cable", "facepull"], epaules: ["latraise", "reardelt"], biceps: ["hammer", "preacher"],
    triceps: ["skullcrusher", "overhead_tri"], quads: ["legext", "hacksquat"], ischios: ["legcurl", "rdl"], fessiers: ["gluteridge", "abduction"],
    abdos: ["crunch", "legraise"], mollets: ["calf_seated", "calf_lecalfgpress"] };
  const out = [];
  for (let i = 0; i < 3; i++) out.push(ses(startDay + i * 3, [
    ...targets.map((t) => ({ key: t.exKey, sets: [setFor(t, f)] })),
    ...Object.values(extra).flat().map((k) => ({ key: k, sets: [{ weight: 10, reps: 10 }] })),
  ]));
  return out;
}

test("config : un défi par rang, 10 exos, un par groupe musculaire", () => {
  assert.equal(TIERS.length, 8);
  for (const t of TIERS.slice(1)) {
    const c = CHALLENGES[t.key];
    assert.equal(c.length, 10, t.key);
    assert.deepEqual(c.map((s) => s.muscle).sort(), [...MUSCLE_KEYS].sort(), t.key);
    c.forEach((s) => assert.ok(EX[s.ex], `exo inconnu ${s.ex}`));
  }
});

test("difficulté croissante d'un rang au suivant (même muscle, même exo)", () => {
  for (const m of MUSCLE_KEYS) {
    let prev = null;
    for (let i = 1; i < 8; i++) {
      const t = challengeFor(i, 75, ctx({ bodyweight: 75 })).find((s) => s.muscle === m);
      const d = t.kind === "time" ? t.secs : t.kind === "reps" ? t.reps : (t.kind === "bwload" ? 75 + t.kg : t.kg) * (1 + t.reps / 30);
      if (prev && prev.exKey === t.exKey && prev.kind === t.kind) assert.ok(d >= prev.d, `${m} rang ${i}`);
      prev = { exKey: t.exKey, kind: t.kind, d };
    }
  }
});

test("Argent reste accessible (développé haltères absent, charges légères)", () => {
  const argent = challengeFor(1, 78, ctx());
  const pecs = argent.find((s) => s.muscle === "pecs");
  assert.equal(pecs.kind, "reps");
  const dbOr = challengeFor(2, 78, ctx()).find((s) => s.exKey === "bench_db");
  assert.ok(dbOr.kg <= 16, `bench_db Or = ${dbOr.kg}`);
});

test("peu de séances -> Non classé", () => {
  const h = [ses(90, [{ key: "bench", sets: [{ weight: 70, reps: 3 }] }])];
  const { view, global } = computeAllViews(migrateRanks(null, { tier: "grandmaitre" }, ctx()), h, ctx());
  assert.equal(view.ranked, false);
  assert.equal(global, 0);
  assert.equal(view.legacy.tier, "grandmaitre");
});

test("classé -> Bronze ; défi verrouillé si trop faible, débloqué si proche", () => {
  let h = historyFor(1, 0.6);
  let r = reconcileRanks(null, h, ctx());
  assert.ok(r.events.some((e) => e.type === "ranked"));
  let v = computeAllViews(r.state, h, ctx()).view;
  assert.equal(v.tier.key, "bronze");
  assert.equal(v.blocked, "not_ready");
  h = historyFor(1, 0.9);
  v = computeAllViews(reconcileRanks(null, h, ctx()).state, h, ctx()).view;
  assert.equal(v.canStart, true);
});

test("défi : 8/10 cochés -> rang supérieur ; 7/10 -> échec", () => {
  const h = historyFor(1, 0.9);
  const base = reconcileRanks(null, h, ctx()).state;
  const s1 = startChallenge(base, h, ctx());
  assert.equal(s1.error, null);
  let st = s1.state;
  s1.attempt.slots.slice(0, 7).forEach((t) => (st = markSlot(st, t.exKey, true)));
  let f = finishChallenge(st, h, ctx({ now: T0 + 101 * DAY }));
  assert.equal(f.result, "failed"); assert.equal(f.state.tierIdx, 0);
  st = s1.state;
  s1.attempt.slots.slice(0, 8).forEach((t) => (st = markSlot(st, t.exKey, true)));
  f = finishChallenge(st, h, ctx({ now: T0 + 101 * DAY }));
  assert.equal(f.result, "success"); assert.equal(f.state.tierIdx, 1);
  assert.ok(rankDates(f.state).dates.argent);
  // et le défi suivant est celui du rang Or
  assert.equal(computeAllViews(f.state, h, ctx()).view.nextTier.key, "or");
});

test("séance pendant le défi : exos détectés automatiquement, décochables", () => {
  const h = historyFor(1, 0.9);
  const s1 = startChallenge(reconcileRanks(null, h, ctx()).state, h, ctx());
  const t = s1.attempt.slots[0];
  assert.equal(setMeetsTarget(t, setFor(t, 0.8), 78), false);
  const h2 = [ses(101, [{ key: t.exKey, sets: [setFor(t)] }]), ...h];
  const r = reconcileRanks(s1.state, h2, ctx({ now: T0 + 101.5 * DAY }));
  assert.ok(r.events.some((e) => e.type === "progress" && e.newly.includes(t.exKey)));
  let v = computeAllViews(r.state, h2, ctx({ now: T0 + 101.5 * DAY })).view;
  assert.equal(v.attempt.count, 1);
  v = computeAllViews(markSlot(r.state, t.exKey, false), h2, ctx({ now: T0 + 101.5 * DAY })).view;
  assert.equal(v.attempt.count, 0);
});

test("échéance : jugé automatiquement ; délai avant de retenter ; abandon", () => {
  const h = historyFor(1, 0.9);
  const s1 = startChallenge(reconcileRanks(null, h, ctx()).state, h, ctx());
  const r = reconcileRanks(s1.state, h, ctx({ now: T0 + 115 * DAY }));
  assert.ok(r.events.some((e) => e.type === "failed"));
  assert.equal(computeAllViews(r.state, h, ctx({ now: T0 + 115 * DAY })).view.blocked, "cooldown");
  assert.equal(abandonChallenge(s1.state, h, ctx()).state.attempts.at(-1).result, "abandoned");
});

test("poids de corps et migration v2 -> v3, fusion", () => {
  assert.ok(challengeFor(2, 100, ctx())[0].kg > challengeFor(2, 58, ctx())[0].kg);
  assert.equal(Math.round(effectiveBw(75)), 75);
  const v2 = { version: 2, migration: { legacy: { pecs: { tier: "maitre" } } }, muscles: { pecs: { tierIdx: 1, rankedAt: 5 }, dos: { tierIdx: 0 } } };
  const v3 = migrateRanks(v2, null, ctx());
  assert.equal(v3.version, 3); assert.equal(v3.tierIdx, 1);
  const a = { ...createRanksState(1), tierIdx: 2, promotions: [{ tierIdx: 1, at: 1 }, { tierIdx: 2, at: 2 }] };
  assert.equal(mergeRanks(a, createRanksState(1)).tierIdx, 2);
});
