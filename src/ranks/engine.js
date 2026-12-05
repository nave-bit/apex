/* =========================================================================
   APEX — Rang global par défis : MOTEUR (logique pure, sans React ni stockage)
   -------------------------------------------------------------------------
   Règles :
   1. Un muscle est « classé » quand l'utilisateur a fait au moins
      MIN_DISTINCT_EXERCISES exercices qui le travaillent, chacun sur au moins
      MIN_SESSIONS_PER_EXERCISE séances. Le rang global apparaît (Bronze) quand
      au moins MIN_RANKED_MUSCLES muscles sont classés. Avant : « Non classé ».
   2. On ne monte qu'en réussissant le défi du rang visé : 10 exercices (un par
      groupe musculaire), objectifs en multiple du poids de corps, plus durs à
      chaque rang.
   3. Le défi n'est lançable que si les séances récentes montrent que
      l'utilisateur est proche des objectifs (seuils dans config.js).
   4. Une fois lancé, l'utilisateur coche les exercices réussis (une série de
      séance qui atteint l'objectif les coche aussi automatiquement). Il valide
      son défi : PASS_MIN réussis (8/10 par défaut) = montée d'un rang, sinon
      échec et nouvelle tentative possible après RETRY_COOLDOWN_DAYS.
      À l'échéance (ATTEMPT_DAYS), le défi est jugé automatiquement.

   Fonctions pures : elles prennent un état et renvoient un nouvel état.

   ctx = {
     exercises : { [key]: { key, name, bw, perHand, isTime, muscles } },
     bodyweight: number (kg),
     now?      : timestamp ms (défaut Date.now()),
     settings? / challenges? / tiers? : surcharges de config.js (tests…)
   }
   ========================================================================= */
import { TIERS as DEFAULT_TIERS, RANK_SETTINGS, CHALLENGES as DEFAULT_CHALLENGES } from "./config.js";

export const RANKS_VERSION = 3;
export const MUSCLE_KEYS = ["pecs", "dos", "epaules", "biceps", "triceps", "quads", "ischios", "fessiers", "abdos", "mollets"];
const DAY = 864e5;

/* ------------------------------ helpers -------------------------------- */
const cfgOf = (ctx = {}) => ({
  S: { ...RANK_SETTINGS, ...(ctx.settings || {}) },
  C: ctx.challenges || DEFAULT_CHALLENGES,
  T: ctx.tiers || DEFAULT_TIERS,
  now: ctx.now ?? Date.now(),
  bw: Number(ctx.bodyweight) || 0,
  EX: ctx.exercises || {},
});
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const roundTo = (v, step) => Math.round(v / step) * step;
const e1rm = (w, r) => (r <= 1 ? w : w * (1 + r / 30)); // Epley, comme le reste de l'appli
const uid = () => Math.random().toString(36).slice(2, 10);
const tsOf = (s) => { const t = +new Date(s?.date); return Number.isFinite(t) ? t : 0; };
const dayOf = (ts) => new Date(ts).toISOString().slice(0, 10);

export function effectiveBw(bw, settings = RANK_SETTINGS) {
  const S = { ...RANK_SETTINGS, ...settings };
  const b = clamp(num(bw), S.BW_MIN, S.BW_MAX);
  return S.BW_REF * Math.pow(b / S.BW_REF, S.BW_SCALING_EXP);
}

/* ------------------------- index de l'historique ------------------------ */
export function indexHistory(history) {
  const idx = {};
  (Array.isArray(history) ? history : []).forEach((s) => {
    const ts = tsOf(s); if (!ts) return;
    (s.exercises || []).forEach((se) => {
      if (!se?.key || !Array.isArray(se.sets)) return;
      const sets = se.sets.filter((st) => num(st?.reps) > 0 || num(st?.secs) > 0);
      if (!sets.length) return;
      (idx[se.key] ||= []).push({ ts, day: dayOf(ts), sessionId: s.id, sets });
    });
  });
  Object.values(idx).forEach((l) => l.sort((a, b) => a.ts - b.ts));
  return idx;
}

/* ------------------------------ objectifs ------------------------------ */
/* kind : "load" (charge × reps) | "bwload" (PDC + lest × reps) | "reps" | "time" */
export function slotTarget(slot, bw, ctx = {}) {
  const { S, EX } = cfgOf(ctx);
  const ex = EX[slot.ex] || { key: slot.ex, name: slot.ex };
  const base = { exKey: slot.ex, name: ex.name || slot.ex, muscle: slot.muscle || ex.primary || null, perHand: !!ex.perHand };
  if (slot.secs != null) return { ...base, kind: "time", secs: slot.secs };
  const reps = slot.reps || 1;
  if (slot.x == null || (ex.bw && slot.x <= 0)) return { ...base, kind: "reps", reps };
  const kg = bw ? roundTo(slot.x * effectiveBw(bw, S), S.LOAD_ROUNDING) : null;
  return { ...base, kind: ex.bw ? "bwload" : "load", reps, x: slot.x, kg };
}

/* Les 10 objectifs du défi pour passer au rang `toTier` (1..7). */
export function challengeFor(toTier, bw, ctx = {}) {
  const { C, T } = cfgOf(ctx);
  return (C[T[toTier]?.key] || []).map((slot) => slotTarget(slot, bw, ctx));
}

export function formatTarget(t) {
  const f = (v) => String(Math.round(v * 100) / 100).replace(".", ",");
  if (t.kind === "time") return `${t.secs} s`;
  if (t.kind === "reps") return `${t.reps} reps au poids du corps`;
  if (t.kind === "bwload") return `PDC + ${t.kg == null ? "?" : f(t.kg)} kg × ${t.reps}`;
  return `${t.kg == null ? "?" : f(t.kg)} kg${t.perHand ? "/main" : ""} × ${t.reps}`;
}

/* --------------------------- comparaison série ------------------------- */
export function setReadiness(t, set, bw) {
  const reps = num(set?.reps), w = num(set?.weight);
  if (t.kind === "time") return t.secs ? num(set?.secs) / t.secs : 0;
  if (!reps) return 0;
  if (t.kind === "reps") return reps / t.reps;
  if (t.kind === "bwload") { const b = num(bw); return b ? e1rm(b + w, reps) / e1rm(b + t.kg, t.reps) : 0; }
  const load = set?.pd ? num(bw) + w : w;
  return t.kg ? e1rm(load, reps) / e1rm(t.kg, t.reps) : 0;
}
/* Une série de séance atteint-elle l'objectif (charge ET reps, ou durée) ? */
export function setMeetsTarget(t, set, bw) {
  const reps = num(set?.reps), w = num(set?.weight), eps = 1e-9;
  if (t.kind === "time") return num(set?.secs) >= t.secs;
  if (t.kind === "reps") return reps >= t.reps;
  if (t.kg == null) return false;
  const load = t.kind === "bwload" ? w : (set?.pd ? num(bw) + w : w);
  return reps >= t.reps && load + eps >= t.kg;
}

/* ----------------------------- classement ------------------------------ */
export function muscleEligibility(muscle, idx, ctx = {}) {
  const { S, EX } = cfgOf(ctx);
  const o = S.ELIGIBILITY_OVERRIDES?.[muscle] || {};
  const needEx = o.MIN_DISTINCT_EXERCISES ?? S.MIN_DISTINCT_EXERCISES;
  const needSes = o.MIN_SESSIONS_PER_EXERCISE ?? S.MIN_SESSIONS_PER_EXERCISE;
  const share = o.MIN_MUSCLE_SHARE ?? S.MIN_MUSCLE_SHARE;
  const perExercise = Object.entries(idx)
    .filter(([k]) => (EX[k]?.muscles?.[muscle] || 0) >= share)
    .map(([k, list]) => ({ exKey: k, name: EX[k]?.name || k, sessions: new Set(list.map((e) => e.day)).size }))
    .sort((a, b) => b.sessions - a.sessions);
  const qualified = perExercise.filter((e) => e.sessions >= needSes).length;
  return { muscle, ok: qualified >= needEx, qualified, needExercises: needEx, needSessions: needSes, perExercise };
}
export function eligibility(idx, ctx = {}) {
  const { S } = cfgOf(ctx);
  const muscles = Object.fromEntries(MUSCLE_KEYS.map((m) => [m, muscleEligibility(m, idx, ctx)]));
  const rankedMuscles = Object.values(muscles).filter((m) => m.ok).length;
  return { ok: rankedMuscles >= S.MIN_RANKED_MUSCLES, rankedMuscles, needMuscles: S.MIN_RANKED_MUSCLES, muscles };
}

/* ------------------------------ préparation ---------------------------- */
export function readiness(toTier, idx, ctx = {}) {
  const { S, now, bw } = cfgOf(ctx);
  const since = now - S.RECENT_DAYS * DAY;
  const slots = challengeFor(toTier, bw, ctx).map((t) => {
    let best = 0;
    (idx[t.exKey] || []).forEach((e) => {
      if (e.ts < since || e.ts > now) return;
      e.sets.forEach((st) => { const r = setReadiness(t, st, bw); if (r > best) best = r; });
    });
    return { ...t, readiness: best, ready: best >= S.SLOT_READY };
  });
  const readyCount = slots.filter((s) => s.ready).length;
  const avg = slots.length ? slots.reduce((a, s) => a + Math.min(1, s.readiness), 0) / slots.length : 0;
  const needReady = Math.min(S.MIN_READY_SLOTS, slots.length);
  const unlocked = !!bw && slots.length > 0 && readyCount >= needReady && avg >= S.MIN_AVG_READINESS;
  return { toTier, slots, readyCount, needReady, avg, needAvg: S.MIN_AVG_READINESS, unlocked };
}

/* -------------------------- évaluation tentative ----------------------- */
/* Un exercice est réussi s'il est coché par l'utilisateur, ou détecté dans une
   séance pendant la tentative (sauf s'il a été décoché à la main). */
export function evaluateAttempt(attempt, idx, ctx = {}) {
  const { S, now } = cfgOf(ctx);
  const end = Math.min(attempt.expiresAt, now);
  const marks = attempt.marks || {};
  const slots = attempt.slots.map((t) => {
    let detected = null;
    if (S.AUTO_DETECT) for (const e of idx[t.exKey] || []) {
      if (e.ts < attempt.startedAt || e.ts > end) continue;
      const st = e.sets.find((s) => setMeetsTarget(t, s, attempt.bodyweight));
      if (st) { detected = { at: e.ts, sessionId: e.sessionId, set: st }; break; }
    }
    const mark = marks[t.exKey];
    const success = mark === true || (mark !== false && !!detected);
    return { ...t, success, detected, manual: mark === true || mark === false };
  });
  const count = slots.filter((s) => s.success).length;
  return { slots, count, total: slots.length, passMin: Math.min(S.PASS_MIN, slots.length), passed: count >= Math.min(S.PASS_MIN, slots.length) };
}

/* ------------------------------- état ---------------------------------- */
export function createRanksState(now = Date.now()) {
  return { version: RANKS_VERSION, createdAt: now, migration: null, tierIdx: 0, rankedAt: null, promotions: [], attempt: null, attempts: [] };
}

/* Migration : ancien système (score) ou v2 (rangs par muscle) -> rang global v3.
   legacy = ancien rang pour mémoire, ex. { tier: "grandmaitre", label: "Grand Maître 2" }. */
export function migrateRanks(oldState, legacy, ctx = {}) {
  const { S, now } = cfgOf(ctx);
  if (oldState?.version >= RANKS_VERSION) return oldState;
  const st = createRanksState(now);
  if (oldState?.version === 2) {
    const ms = Object.values(oldState.muscles || {});
    st.tierIdx = ms.reduce((m, x) => Math.max(m, x.tierIdx || 0), 0);
    st.rankedAt = ms.map((x) => x.rankedAt).filter(Boolean).sort((a, b) => a - b)[0] || null;
    st.migration = oldState.migration || { at: now, mode: S.MIGRATION_MODE, legacy: null };
    return st;
  }
  st.migration = { at: now, mode: S.MIGRATION_MODE, legacy: legacy || null, forcedRanked: S.MIGRATION_MODE === "bronze" && !!legacy };
  return st;
}

/* ------------------------------- vue ----------------------------------- */
export function rankView(state, idx, ctx = {}) {
  const { S, T, now, bw } = cfgOf(ctx);
  const s = state?.version >= RANKS_VERSION ? state : createRanksState(now);
  const elig = eligibility(idx, ctx);
  const ranked = elig.ok || s.tierIdx > 0 || !!s.migration?.forcedRanked;
  const maxed = s.tierIdx >= T.length - 1;
  const lastFail = [...s.attempts].reverse().find((a) => a.result !== "success");
  const cooldownUntil = lastFail ? lastFail.endedAt + S.RETRY_COOLDOWN_DAYS * DAY : 0;
  const next = ranked && !maxed ? readiness(s.tierIdx + 1, idx, ctx) : null;
  const attempt = s.attempt ? { ...s.attempt, ...evaluateAttempt(s.attempt, idx, ctx),
    daysLeft: Math.max(0, Math.ceil((s.attempt.expiresAt - now) / DAY)) } : null;
  let blocked = null;
  if (!ranked) blocked = "unranked";
  else if (maxed) blocked = "maxed";
  else if (attempt) blocked = "in_progress";
  else if (!bw) blocked = "no_bodyweight";
  else if (now < cooldownUntil) blocked = "cooldown";
  else if (!next?.unlocked) blocked = "not_ready";
  return {
    ranked, tierIdx: ranked ? s.tierIdx : null, tier: ranked ? T[s.tierIdx] : null,
    nextTier: ranked && !maxed ? T[s.tierIdx + 1] : null, eligibility: elig, next, attempt,
    cooldownUntil: now < cooldownUntil ? cooldownUntil : null, canStart: blocked === null, blocked, maxed,
    promotions: s.promotions, attempts: s.attempts, legacy: s.migration?.legacy || null,
  };
}

/* Scores 0..1 pour l'affichage existant (emblèmes, avatar, radar, classements) :
   - global : rang du défi + préparation au prochain défi (paliers 1→3) ;
   - muscle : même rang global si le muscle est classé, palier selon la préparation
     de l'exercice du défi qui travaille ce muscle. 0 = Non classé. */
export function computeAllViews(state, history, ctx = {}) {
  const { T, S, EX } = cfgOf(ctx);
  const idx = indexHistory(history);
  const view = rankView(state, idx, ctx);
  const n = T.length;
  const within = (v) => (view.maxed ? 0.999 : clamp(v || 0, 0.001, 0.999));
  const global = view.ranked ? (view.tierIdx + within(view.next?.avg)) / n : 0;
  const muscles = {};
  MUSCLE_KEYS.forEach((m) => {
    if (!view.ranked || !view.eligibility.muscles[m].ok) { muscles[m] = 0; return; }
    const rel = (view.next?.slots || []).filter((s) => (EX[s.exKey]?.muscles?.[m] || (s.muscle === m ? 1 : 0)) >= S.MIN_MUSCLE_SHARE);
    const r = rel.length ? rel.reduce((a, s) => a + Math.min(1, s.readiness), 0) / rel.length : view.next?.avg;
    muscles[m] = (view.tierIdx + within(r)) / n;
  });
  return { view, global, scores: muscles, idx };
}

/* ------------------------------- actions -------------------------------- */
const norm = (state, ctx) => (state?.version >= RANKS_VERSION ? state : createRanksState(cfgOf(ctx).now));

export function startChallenge(state, history, ctx = {}) {
  const { S, now, bw } = cfgOf(ctx);
  state = norm(state, ctx);
  const v = rankView(state, indexHistory(history), ctx);
  if (!v.canStart) return { state, error: v.blocked };
  const toTier = state.tierIdx + 1;
  const attempt = { id: uid(), toTier, startedAt: now, expiresAt: now + S.ATTEMPT_DAYS * DAY, bodyweight: bw,
    slots: challengeFor(toTier, bw, ctx), marks: {}, seen: 0 };
  return { state: { ...state, attempt }, error: null, attempt };
}

/* Coche (true), décoche (false) ou remet en automatique (null) un exercice. */
export function markSlot(state, exKey, value) {
  if (!state?.attempt) return state;
  const marks = { ...(state.attempt.marks || {}) };
  if (value === null || value === undefined) delete marks[exKey]; else marks[exKey] = !!value;
  return { ...state, attempt: { ...state.attempt, marks } };
}

function closeAttempt(state, ev, result, at) {
  const a = state.attempt;
  const rec = { id: a.id, toTier: a.toTier, startedAt: a.startedAt, endedAt: at, result, succeeded: ev.count, total: ev.total,
    done: ev.slots.filter((s) => s.success).map((s) => s.exKey) };
  const base = { ...state, attempt: null, attempts: [...state.attempts, rec].slice(-50) };
  if (result !== "success") return base;
  return { ...base, tierIdx: a.toTier, rankedAt: state.rankedAt || at,
    promotions: [...state.promotions, { tierIdx: a.toTier, at, attemptId: a.id }] };
}

/* L'utilisateur valide son défi : ≥ PASS_MIN réussis -> rang supérieur, sinon échec. */
export function finishChallenge(state, history, ctx = {}) {
  const { now } = cfgOf(ctx);
  if (!state?.attempt) return { state, result: null };
  const ev = evaluateAttempt(state.attempt, indexHistory(history), ctx);
  const result = ev.passed ? "success" : "failed";
  return { state: closeAttempt(state, ev, result, now), result, count: ev.count, total: ev.total, tierIdx: ev.passed ? state.attempt.toTier : state.tierIdx };
}

export function abandonChallenge(state, history, ctx = {}) {
  const { now } = cfgOf(ctx);
  if (!state?.attempt) return { state };
  const ev = evaluateAttempt(state.attempt, indexHistory(history), ctx);
  return { state: closeAttempt(state, ev, "abandoned", now) };
}

/* À appeler après chaque séance, au démarrage et après une synchro.
   Événements :
     { type: "ranked" }                          entrée en Bronze
     { type: "progress", count, total, newly }   exos détectés dans une séance
     { type: "rankup", tierIdx } / { type: "failed", count, total }  jugement à l'échéance */
export function reconcileRanks(state, history, ctx = {}) {
  const { now } = cfgOf(ctx);
  let s = norm(state, ctx);
  let changed = s !== state;
  const idx = indexHistory(history);
  const events = [];
  if (!s.rankedAt && eligibility(idx, ctx).ok) { s = { ...s, rankedAt: now }; events.push({ type: "ranked" }); changed = true; }
  if (s.attempt) {
    const ev = evaluateAttempt(s.attempt, idx, ctx);
    const detectedKeys = ev.slots.filter((x) => x.detected && x.success).map((x) => x.exKey);
    const seen = new Set(s.attempt.seenKeys || []);
    const newly = detectedKeys.filter((k) => !seen.has(k));
    if (newly.length) {
      events.push({ type: "progress", count: ev.count, total: ev.total, newly });
      s = { ...s, attempt: { ...s.attempt, seenKeys: [...seen, ...newly] } }; changed = true;
    }
    if (now > s.attempt.expiresAt) {
      const result = ev.passed ? "success" : "failed";
      events.push(ev.passed ? { type: "rankup", tierIdx: s.attempt.toTier } : { type: "failed", count: ev.count, total: ev.total });
      s = closeAttempt(s, ev, result, s.attempt.expiresAt); changed = true;
    }
  }
  return changed ? { state: s, events, changed: true } : { state, events, changed: false };
}

/* Date du 1er passage dans chaque rang + rang max atteint. */
export function rankDates(state, ctx = {}) {
  const { T } = cfgOf(ctx);
  const dates = {}; let maxIdx = -1;
  if (state?.version >= RANKS_VERSION) {
    if (state.rankedAt) { dates[T[0].key] = new Date(state.rankedAt).toISOString(); maxIdx = 0; }
    state.promotions.forEach((p) => { const k = T[p.tierIdx]?.key; if (k && !dates[k]) dates[k] = new Date(p.at).toISOString(); maxIdx = Math.max(maxIdx, p.tierIdx); });
  }
  return { dates, maxIdx };
}

/* ------------------------ fusion (synchro cloud) ------------------------ */
export function mergeRanks(a, b) {
  const ok = (x) => x?.version >= RANKS_VERSION;
  if (!ok(a)) return ok(b) ? b : (a || b || null);
  if (!ok(b)) return a;
  const attempts = [...new Map([...a.attempts, ...b.attempts].map((x) => [x.id, x])).values()].sort((p, q) => p.startedAt - q.startedAt).slice(-50);
  const promo = new Map();
  [...a.promotions, ...b.promotions].forEach((p) => { const o = promo.get(p.tierIdx); if (!o || p.at < o.at) promo.set(p.tierIdx, p); });
  const tierIdx = Math.max(a.tierIdx || 0, b.tierIdx || 0);
  const closed = new Set(attempts.map((x) => x.id));
  const cand = [a.attempt, b.attempt].filter((x) => x && !closed.has(x.id) && x.toTier > tierIdx).sort((p, q) => q.startedAt - p.startedAt);
  let attempt = cand[0] || null;
  if (attempt && cand[1]?.id === attempt.id) attempt = { ...attempt, marks: { ...(cand[1].marks || {}), ...(attempt.marks || {}) } };
  return { version: RANKS_VERSION, createdAt: Math.min(a.createdAt || Infinity, b.createdAt || Infinity),
    migration: a.migration || b.migration || null, tierIdx,
    rankedAt: [a.rankedAt, b.rankedAt].filter(Boolean).sort((p, q) => p - q)[0] || null,
    promotions: [...promo.values()].sort((p, q) => p.tierIdx - q.tierIdx), attempt, attempts };
}
