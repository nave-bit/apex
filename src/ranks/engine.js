/* =========================================================================
   APEX — Rangs par muscle : MOTEUR (logique pure, sans React ni stockage)
   -------------------------------------------------------------------------
   Règles :
   1. Un muscle est « Non classé » tant que l'utilisateur n'a pas fait au moins
      MIN_DISTINCT_EXERCISES exercices qui le travaillent, chacun sur au moins
      MIN_SESSIONS_PER_EXERCISE séances (jours distincts). Il entre alors en Bronze.
   2. On ne monte qu'en réussissant le défi de passage vers le rang suivant :
      10 exercices, chacun avec un objectif (charge × reps, reps, ou durée)
      exprimé en multiple du poids de corps.
   3. Le défi n'est lançable que si les séances récentes prouvent que
      l'utilisateur en est capable (préparation ≥ seuils de config.js).
   4. Une tentative dure ATTEMPT_DAYS jours. Chaque exercice est validé par une
      série enregistrée PENDANT la tentative qui atteint l'objectif. Les 10 validés
      = montée d'un rang. Sinon échec, et on peut retenter après RETRY_COOLDOWN_DAYS.

   Toutes les fonctions sont pures : elles prennent un état et renvoient un
   nouvel état (jamais de mutation). La validation d'une tentative est
   recalculée à partir de l'historique des séances : supprimer une séance ou
   synchroniser un autre appareil donne toujours un résultat cohérent.

   ctx = {
     exercises : { [key]: { key, name, bw, perHand, isTime, muscles, primary } },
     bodyweight: number (kg),
     now?      : timestamp ms (défaut Date.now()),
     settings? / challenges? / tiers? : surcharges de config.js (tests, A/B…)
   }
   ========================================================================= */
import { TIERS as DEFAULT_TIERS, RANK_SETTINGS, CHALLENGES as DEFAULT_CHALLENGES } from "./config.js";

export const RANKS_VERSION = 2;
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
const pick = (v, i) => (Array.isArray(v) ? v[Math.min(i, v.length - 1)] : v);
const roundTo = (v, step) => Math.round(v / step) * step;
const e1rm = (w, r) => (r <= 1 ? w : w * (1 + r / 30)); // Epley, comme le reste de l'appli
const uid = () => Math.random().toString(36).slice(2, 10);
const tsOf = (s) => { const t = +new Date(s?.date); return Number.isFinite(t) ? t : 0; };
const dayOf = (ts) => new Date(ts).toISOString().slice(0, 10);

/* Poids de corps effectif (correction allométrique, voir config.js). */
export function effectiveBw(bw, settings = RANK_SETTINGS) {
  const S = { ...RANK_SETTINGS, ...settings };
  const b = clamp(num(bw), S.BW_MIN, S.BW_MAX);
  return S.BW_REF * Math.pow(b / S.BW_REF, S.BW_SCALING_EXP);
}

/* ------------------------- index de l'historique ------------------------ */
/* { exKey: [{ ts, day, sessionId, sets }] } trié par date croissante. */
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
/* Objectif concret d'un exercice du défi vers `toTier` (1..7) pour un poids de corps.
   kind : "load" (charge × reps) | "bwload" (PDC + lest × reps) | "reps" | "time" */
export function slotTarget(slot, toTier, bw, ctx = {}) {
  const { S, EX } = cfgOf(ctx);
  const ex = EX[slot.ex] || { key: slot.ex, name: slot.ex };
  const i = toTier - 1;
  const base = { exKey: slot.ex, name: ex.name || slot.ex, perHand: !!ex.perHand };
  if (slot.secs != null) return { ...base, kind: "time", secs: pick(slot.secs, i) };
  const reps = pick(slot.reps, i) || 1;
  const x = slot.x != null ? pick(slot.x, i) : null;
  if (x == null || (ex.bw && x <= 0)) return { ...base, kind: "reps", reps };
  const kg = bw ? roundTo(x * effectiveBw(bw, S), S.LOAD_ROUNDING) : null;
  return { ...base, kind: ex.bw ? "bwload" : "load", reps, x, kg };
}

export function challengeFor(muscle, toTier, bw, ctx = {}) {
  const { C } = cfgOf(ctx);
  return (C[muscle] || []).map((slot) => slotTarget(slot, toTier, bw, ctx));
}

/* Texte lisible d'un objectif : « 46,5 kg × 5 (0,8 × PDC) ». */
export function formatTarget(t) {
  const f = (v) => String(Math.round(v * 100) / 100).replace(".", ",");
  if (t.kind === "time") return `${t.secs} s`;
  if (t.kind === "reps") return `${t.reps} reps au poids du corps`;
  if (t.kind === "bwload") return `PDC + ${t.kg == null ? "?" : f(t.kg)} kg × ${t.reps} (lest ${f(t.x)} × PDC)`;
  return `${t.kg == null ? "?" : f(t.kg)} kg${t.perHand ? "/main" : ""} × ${t.reps} (${f(t.x)} × PDC)`;
}

/* --------------------------- comparaison série ------------------------- */
/* Rapport perf / objectif pour une série (1 = objectif atteint, en équivalent 1RM). */
export function setReadiness(t, set, bw) {
  const reps = num(set?.reps), w = num(set?.weight);
  if (t.kind === "time") return t.secs ? num(set?.secs) / t.secs : 0;
  if (!reps) return 0;
  if (t.kind === "reps") return reps / t.reps;
  if (t.kind === "bwload") { const b = num(bw); return b ? e1rm(b + w, reps) / e1rm(b + t.kg, t.reps) : 0; }
  const load = set?.pd ? num(bw) + w : w;
  return t.kg ? e1rm(load, reps) / e1rm(t.kg, t.reps) : 0;
}
/* La série valide-t-elle l'objectif ? */
export function setMeetsTarget(t, set, bw, settings = RANK_SETTINGS) {
  const S = { ...RANK_SETTINGS, ...settings };
  const reps = num(set?.reps), w = num(set?.weight), eps = 1e-9;
  if (t.kind === "time") return num(set?.secs) >= t.secs;
  if (t.kind === "reps") return reps >= t.reps;
  if (t.kg == null) return false;
  if (S.VALIDATION === "e1rm") return setReadiness(t, set, bw) >= 1 - eps;
  const load = t.kind === "bwload" ? w : (set?.pd ? num(bw) + w : w);
  return reps >= t.reps && load + eps >= t.kg;
}

/* ----------------------------- éligibilité ----------------------------- */
export function eligibility(muscle, idx, ctx = {}) {
  const { S, EX } = cfgOf(ctx);
  const o = S.ELIGIBILITY_OVERRIDES?.[muscle] || {};
  const needEx = o.MIN_DISTINCT_EXERCISES ?? S.MIN_DISTINCT_EXERCISES;
  const needSes = o.MIN_SESSIONS_PER_EXERCISE ?? S.MIN_SESSIONS_PER_EXERCISE;
  const share = o.MIN_MUSCLE_SHARE ?? S.MIN_MUSCLE_SHARE;
  const perExercise = Object.entries(idx)
    .filter(([k]) => (EX[k]?.muscles?.[muscle] || 0) >= share)
    .map(([k, list]) => ({ exKey: k, name: EX[k]?.name || k, sessions: new Set(list.map((e) => e.day)).size }))
    .sort((a, b) => b.sessions - a.sessions);
  const qualified = perExercise.filter((e) => e.sessions >= needSes);
  return { ok: qualified.length >= needEx, qualified: qualified.length, needExercises: needEx, needSessions: needSes, perExercise };
}

/* ------------------------------ préparation ---------------------------- */
/* Meilleure perf récente de chaque exo du défi vs son objectif -> déblocage. */
export function readiness(muscle, toTier, idx, ctx = {}) {
  const { S, now, bw } = cfgOf(ctx);
  const since = now - S.RECENT_DAYS * DAY;
  const slots = challengeFor(muscle, toTier, bw, ctx).map((t) => {
    let best = 0, bestSet = null;
    (idx[t.exKey] || []).forEach((e) => {
      if (e.ts < since || e.ts > now) return;
      e.sets.forEach((st) => { const r = setReadiness(t, st, bw); if (r > best) { best = r; bestSet = st; } });
    });
    return { ...t, readiness: best, ready: best >= S.SLOT_READY, bestSet };
  });
  const readyCount = slots.filter((s) => s.ready).length;
  const avg = slots.length ? slots.reduce((a, s) => a + Math.min(1, s.readiness), 0) / slots.length : 0;
  const unlocked = !!bw && slots.length > 0 && readyCount >= Math.min(S.MIN_READY_SLOTS, slots.length) && avg >= S.MIN_AVG_READINESS;
  return { toTier, slots, readyCount, needReady: Math.min(S.MIN_READY_SLOTS, slots.length), avg, needAvg: S.MIN_AVG_READINESS, unlocked };
}

/* -------------------------- évaluation tentative ----------------------- */
/* Recalcule depuis l'historique quels exercices de la tentative sont validés. */
export function evaluateAttempt(attempt, idx, ctx = {}) {
  const { S, now } = cfgOf(ctx);
  const end = Math.min(attempt.expiresAt, now);
  const slots = attempt.slots.map((t) => {
    let hit = null;
    for (const e of idx[t.exKey] || []) {
      if (e.ts < attempt.startedAt || e.ts > end) continue;
      const st = e.sets.find((s) => setMeetsTarget(t, s, attempt.bodyweight, S));
      if (st) { hit = { at: e.ts, sessionId: e.sessionId, set: st }; break; }
    }
    return { ...t, validated: !!hit, hit };
  });
  const count = slots.filter((s) => s.validated).length;
  const complete = count === slots.length && slots.length > 0;
  const completedAt = complete ? Math.max(...slots.map((s) => s.hit.at)) : null;
  return { slots, count, total: slots.length, complete, completedAt };
}

/* ------------------------------- état ---------------------------------- */
const emptyMuscle = () => ({ tierIdx: 0, rankedAt: null, forcedRanked: false, promotions: [], attempt: null, attempts: [] });

export function createRanksState(muscles, now = Date.now()) {
  return { version: RANKS_VERSION, createdAt: now, migration: null,
    muscles: Object.fromEntries(muscles.map((m) => [m, emptyMuscle()])) };
}

/* Migration de l'ancien système (rang calculé sur quelques perfs isolées).
   legacy = { pecs: { tier: "grandmaitre", sub: 2 }, ... } (ancien rang, pour mémoire).
   Personne ne garde son ancien rang : tout le monde repart de Bronze et doit
   remplir la condition minimale puis réussir les défis. */
export function migrateRanks(oldState, legacy, muscles, ctx = {}) {
  const { S, now } = cfgOf(ctx);
  if (oldState?.version >= RANKS_VERSION) return oldState;
  const st = createRanksState(muscles, now);
  st.migration = { at: now, mode: S.MIGRATION_MODE, legacy: legacy || {} };
  if (S.MIGRATION_MODE === "bronze") {
    Object.keys(legacy || {}).forEach((m) => { if (st.muscles[m]) st.muscles[m].forcedRanked = true; });
  }
  return st;
}

function ensureMuscles(state, ctx) {
  const { C, now } = cfgOf(ctx);
  if (!state?.muscles) return createRanksState(Object.keys(C), now);
  const muscles = { ...(state?.muscles || {}) };
  Object.keys(C).forEach((m) => { if (!muscles[m]) muscles[m] = emptyMuscle(); });
  return { ...state, muscles };
}

/* ------------------------------ vue muscle ------------------------------ */
/* Tout ce dont l'écran a besoin pour un muscle. */
export function muscleView(state, muscle, idx, ctx = {}) {
  const { S, T, now, bw } = cfgOf(ctx);
  const m = state?.muscles?.[muscle] || emptyMuscle();
  const elig = eligibility(muscle, idx, ctx);
  const ranked = elig.ok || m.tierIdx > 0 || m.forcedRanked;
  const top = T.length - 1;
  const maxed = m.tierIdx >= top;
  const lastEnd = [...m.attempts].reverse().find((a) => a.result !== "success");
  const lastPromo = m.promotions[m.promotions.length - 1];
  const cooldownUntil = Math.max(
    lastEnd ? lastEnd.endedAt + S.RETRY_COOLDOWN_DAYS * DAY : 0,
    lastPromo ? lastPromo.at + S.MIN_DAYS_BETWEEN_PROMOTIONS * DAY : 0);
  const next = ranked && !maxed ? readiness(muscle, m.tierIdx + 1, idx, ctx) : null;
  const attempt = m.attempt ? { ...m.attempt, ...evaluateAttempt(m.attempt, idx, ctx),
    daysLeft: Math.max(0, Math.ceil((m.attempt.expiresAt - now) / DAY)) } : null;
  let blocked = null;
  if (!ranked) blocked = "unranked";
  else if (maxed) blocked = "maxed";
  else if (attempt) blocked = "in_progress";
  else if (!bw) blocked = "no_bodyweight";
  else if (now < cooldownUntil) blocked = "cooldown";
  else if (!next?.unlocked) blocked = "not_ready";
  return {
    muscle, ranked, tierIdx: ranked ? m.tierIdx : null, tier: ranked ? T[m.tierIdx] : null,
    nextTier: next ? T[m.tierIdx + 1] : null, eligibility: elig, next, attempt,
    cooldownUntil: now < cooldownUntil ? cooldownUntil : null,
    canStart: blocked === null, blocked, maxed,
    history: { promotions: m.promotions, attempts: m.attempts },
    legacy: state?.migration?.legacy?.[muscle] || null,
  };
}

/* Score 0..1 compatible avec l'ancien affichage (RankBadge, avatar, classements) :
   le rang vient UNIQUEMENT des défis ; la partie décimale (paliers 1→3) montre la
   préparation au prochain défi. 0 = Non classé. */
export function displayScore(view, ctx = {}) {
  const { T } = cfgOf(ctx);
  if (!view.ranked) return 0;
  const within = view.maxed ? 0.999 : clamp(view.next?.avg || 0, 0.001, 0.999);
  return (view.tierIdx + within) / T.length;
}

export function computeAllViews(state, history, ctx = {}) {
  const { C } = cfgOf(ctx);
  const idx = indexHistory(history);
  const views = {}, scores = {};
  Object.keys(C).forEach((m) => { views[m] = muscleView(state, m, idx, ctx); scores[m] = displayScore(views[m], ctx); });
  return { views, scores, idx };
}

/* ------------------------------- actions -------------------------------- */
export function startChallenge(state, muscle, history, ctx = {}) {
  const { S, now, bw } = cfgOf(ctx);
  state = ensureMuscles(state, ctx);
  const idx = indexHistory(history);
  const v = muscleView(state, muscle, idx, ctx);
  if (!v.canStart) return { state, error: v.blocked };
  const toTier = v.tierIdx + 1;
  const attempt = { id: uid(), toTier, startedAt: now, expiresAt: now + S.ATTEMPT_DAYS * DAY,
    bodyweight: bw, slots: challengeFor(muscle, toTier, bw, ctx), seen: 0 };
  const m = { ...state.muscles[muscle], attempt };
  return { state: { ...state, muscles: { ...state.muscles, [muscle]: m } }, error: null, attempt };
}

export function abandonChallenge(state, muscle, history, ctx = {}) {
  const { now } = cfgOf(ctx);
  const m = state?.muscles?.[muscle]; if (!m?.attempt) return { state };
  const ev = evaluateAttempt(m.attempt, indexHistory(history), ctx);
  const rec = { id: m.attempt.id, toTier: m.attempt.toTier, startedAt: m.attempt.startedAt, endedAt: now, result: "abandoned", validated: ev.count };
  return { state: { ...state, muscles: { ...state.muscles, [muscle]: { ...m, attempt: null, attempts: [...m.attempts, rec].slice(-50) } } } };
}

/* À appeler après chaque séance, au démarrage et après une synchro.
   Finalise les tentatives (réussite / expiration), date l'entrée en Bronze et
   renvoie des événements pour l'interface :
     { type: "ranked",   muscle, tierIdx: 0 }
     { type: "progress", muscle, count, total, newly: [exKey] }
     { type: "rankup",   muscle, tierIdx }
     { type: "failed",   muscle, toTier, count, total } */
export function reconcileRanks(state, history, ctx = {}) {
  const { now } = cfgOf(ctx);
  let s = ensureMuscles(state, ctx);
  const idx = indexHistory(history);
  const events = [];
  let changed = !state?.muscles || Object.keys(s.muscles).length !== Object.keys(state.muscles).length;
  const muscles = { ...s.muscles };
  for (const mk of Object.keys(muscles)) {
    let m = muscles[mk];
    if (!m.rankedAt && eligibility(mk, idx, ctx).ok) {
      m = { ...m, rankedAt: now }; events.push({ type: "ranked", muscle: mk, tierIdx: m.tierIdx }); changed = true;
    }
    if (m.attempt) {
      const ev = evaluateAttempt(m.attempt, idx, ctx);
      if (ev.count > (m.attempt.seen || 0)) {
        const prev = new Set((m.attempt.seenKeys || []));
        const newly = ev.slots.filter((x) => x.validated && !prev.has(x.exKey)).map((x) => x.exKey);
        events.push({ type: "progress", muscle: mk, count: ev.count, total: ev.total, newly });
        m = { ...m, attempt: { ...m.attempt, seen: ev.count, seenKeys: ev.slots.filter((x) => x.validated).map((x) => x.exKey) } };
        changed = true;
      }
      if (ev.complete) {
        const rec = { id: m.attempt.id, toTier: m.attempt.toTier, startedAt: m.attempt.startedAt, endedAt: ev.completedAt, result: "success", validated: ev.count };
        m = { ...m, tierIdx: m.attempt.toTier, rankedAt: m.rankedAt || ev.completedAt,
          promotions: [...m.promotions, { tierIdx: m.attempt.toTier, at: ev.completedAt, attemptId: m.attempt.id }],
          attempt: null, attempts: [...m.attempts, rec].slice(-50) };
        events.push({ type: "rankup", muscle: mk, tierIdx: m.tierIdx }); changed = true;
      } else if (now > m.attempt.expiresAt) {
        const rec = { id: m.attempt.id, toTier: m.attempt.toTier, startedAt: m.attempt.startedAt, endedAt: m.attempt.expiresAt, result: "failed", validated: ev.count };
        events.push({ type: "failed", muscle: mk, toTier: m.attempt.toTier, count: ev.count, total: ev.total });
        m = { ...m, attempt: null, attempts: [...m.attempts, rec].slice(-50) }; changed = true;
      }
    }
    muscles[mk] = m;
  }
  if (!changed) return { state, events, changed: false };
  return { state: { ...s, muscles }, events, changed: true };
}

/* Date du 1er passage dans chaque rang (tous muscles confondus) + rang max. */
export function rankDates(state, ctx = {}) {
  const { T } = cfgOf(ctx);
  const dates = {}; let maxIdx = -1;
  Object.values(state?.muscles || {}).forEach((m) => {
    if (m.rankedAt) { if (!dates[T[0].key] || m.rankedAt < dates[T[0].key]) dates[T[0].key] = m.rankedAt; maxIdx = Math.max(maxIdx, 0); }
    m.promotions.forEach((p) => { const k = T[p.tierIdx]?.key; if (k && (!dates[k] || p.at < dates[k])) dates[k] = p.at; maxIdx = Math.max(maxIdx, p.tierIdx); });
  });
  Object.keys(dates).forEach((k) => (dates[k] = new Date(dates[k]).toISOString()));
  return { dates, maxIdx };
}

/* ------------------------ fusion (synchro cloud) ------------------------ */
/* Fusion non destructive de deux appareils : le rang le plus haut l'emporte,
   les journaux sont réunis, une tentative terminée d'un côté est close. */
export function mergeRanks(a, b) {
  if (!a?.muscles) return b || a || null;
  if (!b?.muscles) return a;
  const byId = (l) => { const mp = new Map(); l.forEach((x) => x && mp.set(x.id ?? `${x.tierIdx}`, x)); return [...mp.values()]; };
  const muscles = {};
  new Set([...Object.keys(a.muscles), ...Object.keys(b.muscles)]).forEach((k) => {
    const x = a.muscles[k] || emptyMuscle(), y = b.muscles[k] || emptyMuscle();
    const tierIdx = Math.max(x.tierIdx || 0, y.tierIdx || 0);
    const attempts = byId([...(x.attempts || []), ...(y.attempts || [])]).sort((p, q) => p.startedAt - q.startedAt).slice(-50);
    const promoMap = new Map();
    [...(x.promotions || []), ...(y.promotions || [])].forEach((p) => { const o = promoMap.get(p.tierIdx); if (!o || p.at < o.at) promoMap.set(p.tierIdx, p); });
    const closed = new Set(attempts.map((t) => t.id));
    const attempt = [x.attempt, y.attempt].filter((t) => t && !closed.has(t.id) && t.toTier > tierIdx)
      .sort((p, q) => q.startedAt - p.startedAt)[0] || null;
    const rankedAt = [x.rankedAt, y.rankedAt].filter(Boolean).sort((p, q) => p - q)[0] || null;
    muscles[k] = { tierIdx, rankedAt, forcedRanked: !!(x.forcedRanked || y.forcedRanked),
      promotions: [...promoMap.values()].sort((p, q) => p.tierIdx - q.tierIdx), attempt, attempts };
  });
  return { version: Math.max(a.version || 0, b.version || 0), createdAt: Math.min(a.createdAt || Infinity, b.createdAt || Infinity),
    migration: a.migration || b.migration || null, muscles };
}
