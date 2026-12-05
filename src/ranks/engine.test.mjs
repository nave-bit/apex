/* Tests du moteur de rangs : `node --test src/ranks/` */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createRanksState, migrateRanks, reconcileRanks, startChallenge, abandonChallenge,
  computeAllViews, challengeFor, setMeetsTarget, mergeRanks, effectiveBw, rankDates,
} from "./engine.js";
import { CHALLENGES, TIERS } from "./config.js";

/* Catalogue réel (public/exercices.json) au format de l'appli. */
const rows = JSON.parse(readFileSync(new URL("../../public/exercices.json", import.meta.url)));
const EX = Object.fromEntries(rows.map((r) => [r.key, {
  key: r.key, name: r.name, bw: r.bodyweight, perHand: r.per_hand, isTime: r.is_time, primary: r.muscle,
  muscles: Object.keys(r.muscles || {}).length ? r.muscles : { [r.muscle]: 1 },
}]));
const MUSCLES = Object.keys(CHALLENGES);
const DAY = 864e5;
const T0 = Date.UTC(2026, 0, 1);
const ctx = (over = {}) => ({ exercises: EX, bodyweight: 58, now: T0 + 100 * DAY, ...over });
const ses = (day, exercises) => ({ id: `s${day}-${Math.random()}`, date: new Date(T0 + day * DAY).toISOString(), exercises });

test("config : 10 exercices existants par muscle, 7 objectifs croissants", () => {
  assert.equal(TIERS.length, 8);
  for (const m of MUSCLES) {
    assert.equal(CHALLENGES[m].length, 10, m);
    for (const slot of CHALLENGES[m]) {
      assert.ok(EX[slot.ex], `exo inconnu ${slot.ex}`);
      for (const k of ["x", "reps", "secs"]) {
        const v = slot[k]; if (!Array.isArray(v)) continue;
        assert.equal(v.length, 7, `${slot.ex}.${k}`);
      }
      // la difficulté (en équivalent 1RM) ne baisse jamais d'un rang au suivant
      const t = [1, 2, 3, 4, 5, 6, 7].map((i) => challengeFor(m, i, 75, ctx({ bodyweight: 75 })).find((s) => s.exKey === slot.ex));
      const diff = t.map((s) => s.kind === "time" ? s.secs : s.kind === "reps" ? s.reps : (s.kind === "bwload" ? 75 + s.kg : s.kg) * (1 + s.reps / 30));
      for (let i = 1; i < 7; i++) assert.ok(diff[i] >= diff[i - 1], `${m}/${slot.ex} rang ${i + 1}`);
    }
  }
});

test("le cas du problème : 58 kg, 2 perfs isolées -> Non classé", () => {
  const history = [ses(90, [{ key: "bench", sets: [{ weight: 70, reps: 3 }] }]), ses(95, [{ key: "fly", sets: [{ weight: 20, reps: 10 }] }])];
  const st = migrateRanks(null, { pecs: { tier: "grandmaitre", sub: 2 } }, MUSCLES, ctx());
  const { views, scores } = computeAllViews(st, history, ctx());
  assert.equal(views.pecs.ranked, false);
  assert.equal(views.pecs.blocked, "unranked");
  assert.equal(scores.pecs, 0);
  assert.equal(views.pecs.legacy.tier, "grandmaitre");
});

test("3 exos × 3 séances -> Bronze, et pas de saut de rang", () => {
  const history = [];
  for (const d of [80, 85, 90]) history.push(ses(d, [
    { key: "bench", sets: [{ weight: 40, reps: 8 }] }, { key: "incline_db", sets: [{ weight: 12, reps: 10 }] }, { key: "pushup", sets: [{ weight: 0, reps: 15, pd: true }] }]));
  let st = createRanksState(MUSCLES, T0);
  const r = reconcileRanks(st, history, ctx());
  assert.ok(r.events.some((e) => e.type === "ranked" && e.muscle === "pecs"));
  const { views } = computeAllViews(r.state, history, ctx());
  assert.equal(views.pecs.ranked, true);
  assert.equal(views.pecs.tier.key, "bronze");
  assert.equal(views.pecs.nextTier.key, "argent");
  assert.equal(views.pecs.canStart, false); // 3 exos du défi sur 10 : pas prêt
  assert.equal(views.pecs.blocked, "not_ready");
});

/* Historique d'un pratiquant « juste assez fort » pour le défi Bronze -> Argent. */
function strongHistory(bw, startDay, toTier = 1, factor = 1) {
  const c = { exercises: EX, bodyweight: bw };
  const targets = challengeFor("pecs", toTier, bw, c);
  const setFor = (t) => t.kind === "reps" ? { weight: 0, reps: Math.ceil(t.reps * factor) } :
    t.kind === "time" ? { secs: Math.ceil(t.secs * factor) } : { weight: Math.ceil(t.kg * factor * 2) / 2, reps: t.reps };
  const out = [];
  for (let i = 0; i < 3; i++) out.push(ses(startDay + i * 3, targets.map((t) => ({ key: t.exKey, sets: [setFor(t)] }))));
  return out;
}

test("déblocage : il faut prouver ~90 % des objectifs en séance normale", () => {
  const weak = strongHistory(58, 70, 1, 0.75);
  let v = computeAllViews(reconcileRanks(null, weak, ctx()).state, weak, ctx()).views.pecs;
  assert.equal(v.ranked, true);
  assert.equal(v.canStart, false);
  const ok = strongHistory(58, 70, 1, 0.93);
  v = computeAllViews(reconcileRanks(null, ok, ctx()).state, ok, ctx()).views.pecs;
  assert.equal(v.canStart, true, JSON.stringify({ ready: v.next.readyCount, avg: v.next.avg }));
});

test("défi : 10/10 pendant la tentative = montée d'UN rang ; avant la tentative ne compte pas", () => {
  const h = strongHistory(58, 70, 1, 1.0);       // objectifs déjà atteints AVANT le défi
  let st = reconcileRanks(null, h, ctx()).state;
  const s1 = startChallenge(st, "pecs", h, ctx());
  assert.equal(s1.error, null);
  st = s1.state;
  let r = reconcileRanks(st, h, ctx({ now: T0 + 101 * DAY }));
  assert.equal(computeAllViews(r.state, h, ctx()).views.pecs.attempt.count, 0); // anciennes séances ignorées
  // 9 exos validés pendant la tentative
  const targets = s1.attempt.slots;
  const mk = (t) => t.kind === "reps" ? { weight: 0, reps: t.reps } : { weight: t.kg, reps: t.reps };
  const h2 = [ses(101, targets.slice(0, 9).map((t) => ({ key: t.exKey, sets: [mk(t)] }))), ...h];
  r = reconcileRanks(r.state, h2, ctx({ now: T0 + 101.5 * DAY }));
  assert.ok(r.events.some((e) => e.type === "progress" && e.count === 9));
  assert.equal(r.state.muscles.pecs.tierIdx, 0);
  // une série juste sous l'objectif ne valide pas
  const last = targets[9];
  const under = last.kind === "reps" ? { weight: 0, reps: last.reps - 1 } : { weight: last.kg - 0.5, reps: last.reps };
  assert.equal(setMeetsTarget(last, under, 58), false);
  const h3 = [ses(103, [{ key: last.exKey, sets: [mk(last)] }]), ...h2];
  r = reconcileRanks(r.state, h3, ctx({ now: T0 + 103.5 * DAY }));
  assert.ok(r.events.some((e) => e.type === "rankup" && e.tierIdx === 1));
  assert.equal(r.state.muscles.pecs.tierIdx, 1);
  assert.equal(rankDates(r.state).dates.argent.slice(0, 10), new Date(T0 + 103 * DAY).toISOString().slice(0, 10));
});

test("échec à expiration, délai avant de retenter, abandon", () => {
  const h = strongHistory(58, 70, 1, 1.0);
  let st = startChallenge(reconcileRanks(null, h, ctx()).state, "pecs", h, ctx()).state;
  let r = reconcileRanks(st, h, ctx({ now: T0 + 100 * DAY + 15 * DAY }));
  assert.ok(r.events.some((e) => e.type === "failed"));
  assert.equal(r.state.muscles.pecs.attempt, null);
  let v = computeAllViews(r.state, h, ctx({ now: T0 + 116 * DAY })).views.pecs;
  assert.equal(v.blocked, "cooldown");
  // après le délai, les perfs datent de > 60 j : il faut re-prouver son niveau
  v = computeAllViews(r.state, h, ctx({ now: T0 + 140 * DAY })).views.pecs;
  assert.equal(v.blocked, "not_ready");
  const ab = abandonChallenge(startChallenge(reconcileRanks(null, h, ctx()).state, "pecs", h, ctx()).state, "pecs", h, ctx());
  assert.equal(ab.state.muscles.pecs.attempts.at(-1).result, "abandoned");
});

test("poids de corps : objectifs proportionnels, corrigés pour les lourds", () => {
  const b58 = challengeFor("pecs", 1, 58, ctx())[0].kg, b100 = challengeFor("pecs", 1, 100, ctx())[0].kg;
  assert.ok(b100 > b58);
  assert.ok(b100 / 100 < b58 / 58); // ratio plus bas pour le plus lourd
  assert.equal(Math.round(effectiveBw(75)), 75);
});

test("fusion de deux appareils : rang max, tentative close", () => {
  const h = strongHistory(58, 70, 1, 1.0);
  const base = reconcileRanks(null, h, ctx()).state;
  const a = startChallenge(base, "pecs", h, ctx()).state;
  const b = { ...base, muscles: { ...base.muscles, dos: { ...base.muscles.dos, tierIdx: 2, promotions: [{ tierIdx: 1, at: 1 }, { tierIdx: 2, at: 2 }] } } };
  const m = mergeRanks(a, b);
  assert.equal(m.muscles.dos.tierIdx, 2);
  assert.ok(m.muscles.pecs.attempt);
  const closed = abandonChallenge(a, "pecs", h, ctx()).state;
  assert.equal(mergeRanks(a, closed).muscles.pecs.attempt, null);
});
