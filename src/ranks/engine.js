/* =========================================================================
   APEX — Rangs : MOTEUR (logique pure, sans React ni stockage)
   -------------------------------------------------------------------------
   Deux classements indépendants :

   1. RANG PAR MUSCLE (calculé dans App.jsx comme avant, à partir des perfs).
      Seule règle ajoutée ici : un muscle est « Non classé » tant que
      l'utilisateur n'a pas fait MIN_DISTINCT_EXERCISES exercices qui le
      travaillent, chacun sur MIN_SESSIONS_PER_EXERCISE séances.

   2. RANG GLOBAL (bloqué) : pour obtenir un rang, il faut un certain nombre
      d'exercices AU NIVEAU de ce rang (ou au-dessus) — ex. 15 exercices niveau
      Diamant pour être Diamant (RANK_REQUIREMENTS). On monte rang par rang :
      le rang global est le plus haut rang dont la condition ET celles de tous
      les rangs en dessous sont remplies. Un exercice ne compte que s'il a été
      fait sur EXERCISE_MIN_SESSIONS séances.

   Le niveau d'un exercice (son rang) est calculé par l'appli et passé ici :
     levels = [{ exKey, name, primary, tierIdx, score }]   (tierIdx 0..7)
   ========================================================================= */
import { TIERS as DEFAULT_TIERS, RANK_SETTINGS, RANK_REQUIREMENTS } from "./config.js";

export const RANKS_VERSION = 4;
export const MUSCLE_KEYS = ["pecs", "dos", "epaules", "biceps", "triceps", "quads", "ischios", "fessiers", "abdos", "mollets"];

const cfgOf = (ctx = {}) => ({
  S: { ...RANK_SETTINGS, ...(ctx.settings || {}) },
  R: { ...RANK_REQUIREMENTS, ...(ctx.requirements || {}) },
  T: ctx.tiers || DEFAULT_TIERS,
  EX: ctx.exercises || {},
  now: ctx.now ?? Date.now(),
});
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const tsOf = (s) => { const t = +new Date(s?.date); return Number.isFinite(t) ? t : 0; };
const dayOf = (ts) => new Date(ts).toISOString().slice(0, 10);

/* { exKey: nombre de séances (jours distincts) avec au moins une série valide } */
export function sessionCounts(history) {
  const days = {};
  (Array.isArray(history) ? history : []).forEach((s) => {
    const ts = tsOf(s); if (!ts) return;
    (s.exercises || []).forEach((se) => {
      if (!se?.key || !(se.sets || []).some((st) => num(st?.reps) > 0 || num(st?.secs) > 0)) return;
      (days[se.key] ||= new Set()).add(dayOf(ts));
    });
  });
  return Object.fromEntries(Object.entries(days).map(([k, v]) => [k, v.size]));
}

/* ---------------------------- classement muscle ------------------------- */
export function muscleEligibility(muscle, counts, ctx = {}) {
  const { S, EX } = cfgOf(ctx);
  const o = S.ELIGIBILITY_OVERRIDES?.[muscle] || {};
  const needEx = o.MIN_DISTINCT_EXERCISES ?? S.MIN_DISTINCT_EXERCISES;
  const needSes = o.MIN_SESSIONS_PER_EXERCISE ?? S.MIN_SESSIONS_PER_EXERCISE;
  const share = o.MIN_MUSCLE_SHARE ?? S.MIN_MUSCLE_SHARE;
  const perExercise = Object.entries(counts)
    .filter(([k]) => !EX[k]?.custom && (EX[k]?.muscles?.[muscle] || 0) >= share)
    .map(([k, n]) => ({ exKey: k, name: EX[k]?.name || k, sessions: n }))
    .sort((a, b) => b.sessions - a.sessions);
  const qualified = perExercise.filter((e) => e.sessions >= needSes).length;
  return { muscle, ok: qualified >= needEx, qualified, needExercises: needEx, needSessions: needSes, perExercise };
}
export function eligibility(counts, ctx = {}) {
  const { S } = cfgOf(ctx);
  const muscles = Object.fromEntries(MUSCLE_KEYS.map((m) => [m, muscleEligibility(m, counts, ctx)]));
  const rankedMuscles = Object.values(muscles).filter((m) => m.ok).length;
  return { ok: rankedMuscles >= S.MIN_RANKED_MUSCLES, rankedMuscles, needMuscles: S.MIN_RANKED_MUSCLES, muscles };
}

/* ------------------------------ rang global ----------------------------- */
/* levels : [{ exKey, name, primary, tierIdx, score }] ; counts : sessionCounts(history) */
export function globalRank(levels, counts, ctx = {}) {
  const { S, R, T } = cfgOf(ctx);
  const elig = eligibility(counts, ctx);
  const valid = levels.filter((l) => l.tierIdx != null && (counts[l.exKey] || 0) >= S.EXERCISE_MIN_SESSIONS);
  const pending = levels.filter((l) => l.tierIdx != null && (counts[l.exKey] || 0) < S.EXERCISE_MIN_SESSIONS);
  const atLeast = (t) => valid.filter((l) => l.tierIdx >= t);
  const tiers = T.map((tier, t) => {
    const need = t === 0 ? 0 : (R[tier.key] ?? Infinity);
    const have = t === 0 ? valid.length : atLeast(t).length;
    return { tier, tierIdx: t, need, have, ok: have >= need };
  });
  let tierIdx = null;
  if (elig.ok) { tierIdx = 0; for (let t = 1; t < T.length && tiers[t].ok; t++) tierIdx = t; }
  const ranked = tierIdx !== null;
  const maxed = ranked && tierIdx >= T.length - 1;
  let next = null;
  if (ranked && !maxed) {
    const t = tierIdx + 1;
    const atLevel = atLeast(t).sort((a, b) => b.score - a.score);
    const candidates = valid.filter((l) => l.tierIdx < t).sort((a, b) => b.score - a.score);
    next = { tier: T[t], tierIdx: t, need: tiers[t].need, have: tiers[t].have, missing: Math.max(0, tiers[t].need - tiers[t].have), atLevel, candidates,
      pending: pending.filter((l) => l.tierIdx >= t) };
  }
  return { ranked, tierIdx, tier: ranked ? T[tierIdx] : null, maxed, tiers, next, eligibility: elig, counted: valid.length, pending };
}

/* Score 0..1 pour l'emblème global : rang + progression vers le suivant (paliers 1→3). */
export function globalScore(g, ctx = {}) {
  const { T } = cfgOf(ctx);
  if (!g.ranked) return 0;
  if (g.maxed) return (T.length - 1 + 0.999) / T.length;
  const within = g.next.need ? Math.min(0.999, Math.max(0.001, g.next.have / g.next.need)) : 0.001;
  return (g.tierIdx + within) / T.length;
}

/* ------------------------------- état ---------------------------------- */
/* L'état ne sert qu'à dater les rangs obtenus (le rang lui-même est recalculé). */
export function createRanksState(now = Date.now()) {
  return { version: RANKS_VERSION, createdAt: now, dates: {}, maxIdx: -1, migration: null };
}
export function migrateRanks(old, legacy, ctx = {}) {
  const { S, T, now } = cfgOf(ctx);
  if (old?.version >= RANKS_VERSION) return old;
  const st = createRanksState(now);
  st.migration = old?.migration || { at: now, mode: S.MIGRATION_MODE, legacy: legacy || null };
  if (old?.version === 3) { // reprend les dates des rangs obtenus par défi
    if (old.rankedAt) st.dates[T[0].key] = new Date(old.rankedAt).toISOString();
    (old.promotions || []).forEach((p) => { const k = T[p.tierIdx]?.key; if (k) st.dates[k] = new Date(p.at).toISOString(); });
  }
  return st;
}
/* Note la date du 1er passage dans chaque rang atteint. Renvoie le même objet si rien ne change. */
export function recordRank(state, tierIdx, ctx = {}) {
  const { T, now } = cfgOf(ctx);
  if (tierIdx == null || !state) return state;
  let changed = false; const dates = { ...state.dates };
  for (let t = 0; t <= tierIdx; t++) if (!dates[T[t].key]) { dates[T[t].key] = new Date(now).toISOString(); changed = true; }
  const maxIdx = Math.max(state.maxIdx ?? -1, tierIdx);
  return changed || maxIdx !== state.maxIdx ? { ...state, dates, maxIdx } : state;
}
export function rankDates(state) {
  return { dates: state?.dates || {}, maxIdx: state?.maxIdx ?? -1 };
}
export function mergeRanks(a, b) {
  const ok = (x) => x?.version >= RANKS_VERSION;
  if (!ok(a)) return ok(b) ? b : (a || b || null);
  if (!ok(b)) return a;
  const dates = { ...b.dates };
  Object.entries(a.dates || {}).forEach(([k, v]) => { if (!dates[k] || v < dates[k]) dates[k] = v; });
  return { ...a, dates, maxIdx: Math.max(a.maxIdx ?? -1, b.maxIdx ?? -1), migration: a.migration || b.migration || null,
    createdAt: Math.min(a.createdAt || Infinity, b.createdAt || Infinity) };
}
