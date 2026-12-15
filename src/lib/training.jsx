// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { useState, useMemo } from "react";
import { EXERCISES, EX_BY_KEY, MUSCLES } from "../data/exercises.jsx";
import { bestPerfOf, fmtSet, isPD, setPerf, setValid } from "./helpers.jsx";
import { S } from "../styles.js";
import { isDrop, isWarmup } from "./setTypes.js";

/* ================== PROGRESSION AUTOMATIQUE (double progression) ===================
   Les séries sont pré-remplies avec la dernière séance. Si TOUTES les séries de travail
   ont atteint les reps visées, la charge monte d'un cran ; sinon on garde la charge et
   on vise une rep de plus. */
const BARBELL_KEYS = new Set(["bench", "incline", "deadlift", "rdl", "row", "ohp", "shrug", "curl", "skullcrusher", "squat", "frontsquat", "hipthrust", "gluteridge"]);
export function isBarbell(ex) {
  if (!ex || ex.bw || ex.perHand || ex.isTime) return false;
  if (BARBELL_KEYS.has(ex.key)) return true;
  const txt = `${ex.name} ${ex.equipment || ""} ${(ex.aliases || []).join(" ")}`.toLowerCase();
  return /\bbarre\b|barbell|\(barre\)/.test(txt) && !/poulie|machine|cable|haltère|dumbbell/.test(txt);
}
export function loadIncrement(ex, w) {
  if (ex.perHand) return w < 10 ? 1 : 2;
  if (w > 0 && w < 10) return 1;
  return 2.5;
}
export const roundLoad = (v) => Math.round(v * 4) / 4;
/* Pré-remplissage d'un exo avec la dernière séance + progression automatique.
   nSets = nombre de séries de TRAVAIL prévues. Les échauffements de la dernière séance sont
   repris en tête (mêmes charges), et les séries dégressives gardent leur type. */
export function progressionPlan(ex, lastSets, targetReps, nSets) {
  if (!ex || !lastSets?.length) return null;
  const valid = lastSets.filter((s) => setValid(ex, s));
  if (!valid.length) return null;
  const pick = (i) => valid[Math.min(i, valid.length - 1)];
  const keepType = (src) => (isDrop(src) ? { type: "drop" } : {});
  if (ex.isTime) return { sets: Array.from({ length: nSets }, (_, i) => ({ secs: String(pick(i).secs || ""), done: false, pre: true, ...keepType(pick(i)) })), bumped: false, msg: "Pré-rempli avec ta dernière séance" };
  const tgt = Number(targetReps) || 0;
  const pd = isPD(ex, valid[0]);
  const work = Math.max(...valid.map((s) => Number(s.weight) || 0));
  const workSets = valid.filter((s) => (Number(s.weight) || 0) === work && !isDrop(s));
  const allHit = tgt > 0 && workSets.length >= Math.min(2, nSets) && workSets.every((s) => Number(s.reps) >= tgt);
  const inc = loadIncrement(ex, work);
  let kind = null;
  const warmups = lastSets.filter((s) => isWarmup(s) && (Number(s.weight) || Number(s.reps))).slice(0, 6)
    .map((s) => ({ weight: Number(s.weight) ? String(s.weight) : "", reps: Number(s.reps) ? String(s.reps) : "", done: false, pre: true, type: "warmup", ...(s.pd ? { pd: true } : {}) }));
  const sets = Array.from({ length: nSets }, (_, i) => {
    const src = pick(i); let w = Number(src.weight) || 0, r = Number(src.reps) || 0;
    if (allHit && w === work && !isDrop(src)) {
      if (pd && work === 0) { r = r + 1; kind = "rep"; }        // poids du corps seul : +1 rep
      else { w = roundLoad(work + inc); r = tgt; kind = "load"; } // sinon : +1 cran de charge
    }
    return { weight: w ? String(w) : "", reps: r ? String(r) : (tgt ? String(tgt) : ""), done: false, pre: true, ...(pd && !ex.bw ? { pd: true } : {}), ...keepType(src) };
  });
  const msg = kind === "load" ? `⬆ +${fmtKg(inc)} kg : toutes tes reps (${tgt}) réussies la dernière fois`
    : kind === "rep" ? `⬆ +1 rep : toutes tes reps réussies la dernière fois`
    : tgt ? `Même charge, vise ${tgt} reps sur chaque série pour monter ensuite` : "Pré-rempli avec ta dernière séance";
  return { sets: [...warmups, ...sets], bumped: !!kind, msg };
}
/* Disques à mettre de chaque côté de la barre. */
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
export function platesFor(total, bar = 20) {
  let side = (Number(total) - bar) / 2;
  if (!(side > 0)) return { ok: Number(total) === bar, plates: [], rest: 0 };
  const out = [];
  for (const p of PLATES) { while (side >= p - 1e-9) { out.push(p); side -= p; } }
  return { ok: side < 0.01, plates: out, rest: Math.round(side * 100) / 100 };
}
export const fmtKg = (v) => String(v).replace(".", ",");
// couleurs officielles des disques (kg)
export const PLATE_STYLE = { 25: { background: "#dc2626" }, 20: { background: "#2563eb" }, 15: { background: "#eab308", color: "#1c1917" }, 10: { background: "#16a34a" }, 5: { background: "#f8fafc", color: "#1c1917", border: "1px solid #cbd5e1" }, 2.5: { background: "#1f2937" }, 1.25: { background: "#9ca3af" } };

/* =========================== MINUTEUR DE REPOS ===============================
   Le repos est basé sur une HEURE DE FIN (fiable même si l'écran se verrouille).
   Une notification est programmée via le service worker (/sw.js) : elle s'affiche
   à la fin du repos si l'appli n'est pas au premier plan. */
let _swReg = null;
export async function getSW() {
  if (_swReg) return _swReg;
  try { if ("serviceWorker" in navigator) { _swReg = await navigator.serviceWorker.register("/sw.js"); return _swReg; } } catch {}
  return null;
}
export async function askNotifPermission() {
  try {
    if (!("Notification" in window) || Notification.permission !== "default") return;
    if (localStorage.getItem("apex_notif_asked")) return;
    localStorage.setItem("apex_notif_asked", "1");
    await Notification.requestPermission();
  } catch {}
}
export async function scheduleRestNotif(endTs, body) {
  try {
    const reg = await getSW(); const ms = Math.max(0, endTs - Date.now());
    const target = reg?.active || navigator.serviceWorker?.controller;
    if (target) target.postMessage({ type: "rest", ms, token: endTs, body });
  } catch {}
}
export async function cancelRestNotif() {
  try { const reg = await getSW(); (reg?.active || navigator.serviceWorker?.controller)?.postMessage({ type: "cancel" }); } catch {}
}

/* ============================ STAGNATION =====================================
   Un exo stagne s'il a été fait au moins 3 fois sur les 5 dernières semaines sans
   battre le record d'avant, et que le dernier record date d'au moins 4 semaines. */
const STAG_WINDOW = 35 * 864e5;
function similarExercises(ex, n = 2) {
  const sim = (a, b) => Object.keys({ ...a.muscles, ...b.muscles }).reduce((acc, k) => acc + Math.min(a.muscles[k] || 0, b.muscles[k] || 0), 0);
  return EXERCISES.filter((e) => e.key !== ex.key && !e.custom && e.primary === ex.primary && !e.isTime && !!e.bw === !!ex.bw && !e.extra && !String(e.key).startsWith("fr_"))
    .map((e) => ({ e, s: sim(ex, e) })).sort((a, b) => b.s - a.s).slice(0, n).map((x) => x.e);
}
export function computeStagnation(history, bw, now = Date.now()) {
  const pts = {};
  [...history].sort((a, b) => +new Date(a.date) - +new Date(b.date)).forEach((s) => (s.exercises || []).forEach((se) => {
    const ex = EX_BY_KEY[se.key]; if (!ex) return; const v = bestPerfOf(ex, se.sets, bw); if (v > 0) (pts[se.key] = pts[se.key] || []).push({ t: +new Date(s.date), v });
  }));
  const out = {};
  Object.entries(pts).forEach(([key, arr]) => {
    const recent = arr.filter((p) => now - p.t <= STAG_WINDOW), older = arr.filter((p) => now - p.t > STAG_WINDOW);
    if (recent.length < 3 || older.length < 2) return;
    const bestOld = Math.max(...older.map((p) => p.v)), bestRecent = Math.max(...recent.map((p) => p.v));
    if (bestRecent > bestOld * 1.005) return;
    let lastPR = arr[0]; let best = 0; arr.forEach((p) => { if (p.v > best) { best = p.v; lastPR = p; } });
    const weeks = Math.floor((now - lastPR.t) / (7 * 864e5));
    if (weeks < 4) return;
    const ex = EX_BY_KEY[key];
    out[key] = { weeks, best, variants: similarExercises(ex).map((e) => e.name), deload: ex.isTime || ex.bw ? null : (() => { const raw = (best / (1 + 8 / 30)) * 0.9; const step = loadIncrement(ex, raw); return Math.max(step, Math.round(raw / step) * step); })() };
  });
  return out;
}

/* ============================ OBJECTIFS ======================================
   { id, exKey, weight, reps, deadline, startPerf, createdAt } : la cible est convertie
   en 1RM estimé (setPerf) pour être comparée à ta progression. Date estimée = tendance
   linéaire de ton 1RM sur les 90 derniers jours. */
export function goalStatus(goal, history, lifts, bw) {
  const ex = EX_BY_KEY[goal.exKey]; if (!ex) return null;
  const target = ex.isTime ? Number(goal.weight) : setPerf(ex, { weight: goal.weight, reps: goal.reps || 1, pd: ex.bw }, bw);
  const current = lifts[goal.exKey]?.best1RM || 0;
  const start = Math.min(goal.startPerf || 0, current);
  // Atteint = une VRAIE série a atteint la charge × reps visées (pas seulement le 1RM estimé).
  const gw = Number(goal.weight) || 0, gr = Number(goal.reps) || 1;
  const hit = history.find((s) => (s.exercises || []).some((se) => se.key === goal.exKey && se.sets.some((st) => setValid(ex, st) &&
    (ex.isTime ? Number(st.secs) >= gw : (Number(st.weight) || 0) >= gw && Number(st.reps) >= gr))));
  const done = !!hit;
  let pct = target > start ? Math.max(0, Math.min(1, (current - start) / (target - start))) : (current >= target ? 1 : 0);
  if (!done) pct = Math.min(pct, 0.99);
  const readyToTry = !done && current >= target && target > 0;
  // tendance (moindres carrés) sur 90 jours
  const since = Date.now() - 90 * 864e5; const pts = [];
  history.forEach((s) => { const t = +new Date(s.date); if (t < since) return; const se = s.exercises?.find((e) => e.key === goal.exKey); if (se) { const v = bestPerfOf(ex, se.sets, bw); if (v > 0) pts.push([t / 864e5, v]); } });
  let eta = null, slope = 0;
  if (!done && !readyToTry && pts.length >= 3) {
    const n = pts.length, mx = pts.reduce((a, p) => a + p[0], 0) / n, my = pts.reduce((a, p) => a + p[1], 0) / n;
    const num = pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0), den = pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
    slope = den ? num / den : 0; // unités / jour
    if (slope > 0) eta = Date.now() + ((target - current) / slope) * 864e5;
  }
  const deadline = goal.deadline ? +new Date(goal.deadline) : null;
  const onTrack = done || (eta && deadline ? eta <= deadline : null);
  return { ex, target, current, pct, done, readyToTry, hitDate: hit?.date, eta, slope, deadline, onTrack, points: pts.length };
}

/* ============================ BILAN ==========================================
   Résumé d'une période (7 ou 30 jours) comparé à la période précédente. */
export function periodReport(history, bw, days, now = Date.now()) {
  const span = days * 864e5;
  const inP = (s, a, b) => { const t = +new Date(s.date); return t > a && t <= b; };
  const cur = history.filter((s) => inP(s, now - span, now)), prev = history.filter((s) => inP(s, now - 2 * span, now - span));
  const stats = (list) => {
    let sets = 0, vol = 0, dur = 0; const perMuscle = {};
    list.forEach((s) => { dur += s.durationSec || 0; (s.exercises || []).forEach((se) => { const ex = EX_BY_KEY[se.key]; if (!ex) return;
      se.sets.forEach((st) => { if (!setValid(ex, st)) return; sets++; const load = isPD(ex, st) ? (bw || 0) + (Number(st.weight) || 0) : Number(st.weight) || 0; vol += load * (Number(st.reps) || 0);
        Object.entries(ex.muscles).forEach(([m, w]) => { perMuscle[m] = (perMuscle[m] || 0) + w; }); }); }); });
    return { sessions: list.length, sets, vol: Math.round(vol), dur, perMuscle };
  };
  // records battus pendant la période
  const best = {}; const records = [];
  [...history].sort((a, b) => +new Date(a.date) - +new Date(b.date)).forEach((s) => (s.exercises || []).forEach((se) => {
    const ex = EX_BY_KEY[se.key]; if (!ex) return; const v = bestPerfOf(ex, se.sets, bw); if (!v) return;
    if (best[se.key] && v > best[se.key] && inP(s, now - span, now)) records.push({ exKey: se.key, v, prev: best[se.key], date: s.date, id: s.id });
    best[se.key] = Math.max(best[se.key] || 0, v);
  }));
  // muscles négligés : déjà travaillés mais pas depuis 10 jours
  const lastByMuscle = {};
  history.forEach((s) => (s.exercises || []).forEach((se) => { const ex = EX_BY_KEY[se.key]; if (!ex) return; Object.entries(ex.muscles).forEach(([m, w]) => { if (w >= 0.15) lastByMuscle[m] = Math.max(lastByMuscle[m] || 0, +new Date(s.date)); }); }));
  const neglected = MUSCLES.filter((m) => lastByMuscle[m.key] && now - lastByMuscle[m.key] > 10 * 864e5).map((m) => ({ ...m, days: Math.floor((now - lastByMuscle[m.key]) / 864e5) }))
    .concat(MUSCLES.filter((m) => !lastByMuscle[m.key] && history.length >= 3).map((m) => ({ ...m, days: null })));
  return { cur: stats(cur), prev: stats(prev), records, neglected };
}

/* ========================== ANOMALIES =================================
   Détecte les saisies probablement erronées (erreur humaine) :
   - séance de plus de 3 h (chrono oublié) ;
   - série très au-dessus / en-dessous de ce que la personne fait d'habitude
     sur cet exo (charge, reps ou 1RM). Une séance confirmée (anomalyOk) n'est plus signalée. */
const MAX_SESSION_SEC = 3 * 3600;
export const fmtDur = (sec) => { const m = Math.round((sec || 0) / 60); const h = Math.floor(m / 60); return h ? `${h} h ${String(m % 60).padStart(2, "0")}` : `${m} min`; };
function checkSessionAgainst(session, priorByKey, bw) {
  const out = [];
  if ((session.durationSec || 0) > MAX_SESSION_SEC)
    out.push({ type: "duration", msg: `Durée de ${fmtDur(session.durationSec)} — plus de 3 h, chrono oublié ?` });
  (session.exercises || []).forEach((se) => {
    const ex = EX_BY_KEY[se.key]; if (!ex) return;
    const prior = (priorByKey[se.key] || []).slice(-12);
    if (prior.length < 2) return; // pas assez d'historique pour juger
    const bests = prior.map((p) => p.best).filter((v) => v > 0).sort((a, b) => a - b);
    if (bests.length < 2) return;
    const med = bests[Math.floor(bests.length / 2)], max = bests[bests.length - 1];
    const maxW = Math.max(...prior.map((p) => p.maxW)), maxR = Math.max(...prior.map((p) => p.maxR));
    (se.sets || []).forEach((st, si) => {
      if (!setValid(ex, st)) return;
      const v = setPerf(ex, st, bw), w = Number(st.weight) || 0, r = Number(st.reps) || 0;
      let why = null, field = "weight";
      if (ex.isTime) { if (v > Math.max(med * 2, max * 1.5) && v - max >= 20) { why = `${v} s contre ${max} s de record`; field = "secs"; } }
      else if (maxW > 0 && w > maxW * 1.6 && w - maxW >= 10) why = `${w} kg alors que ton max habituel est ${maxW} kg`;
      else if (maxR > 0 && r > Math.max(maxR * 2, maxR + 10)) { why = `${r} reps alors que ton max habituel est ${maxR}`; field = "reps"; }
      else if (v > Math.max(med * 1.6, max * 1.3) && v - max >= 5) why = `1RM estimé ${Math.round(v)} kg contre ${Math.round(max)} kg de record`;
      else if (!isPD(ex, st) && w > 0 && med >= 20 && v < med * 0.25) why = `${w} kg, très en-dessous d'habitude (faute de frappe ?)`;
      if (why) out.push({ type: "perf", field, exKey: se.key, setIdx: si, msg: `${ex.name} · série ${si + 1} : ${why}` });
    });
  });
  return out;
}
const perfSummary = (ex, sets, bw) => {
  let maxW = 0, maxR = 0;
  (sets || []).forEach((st) => { if (!setValid(ex, st)) return; maxW = Math.max(maxW, Number(st.weight) || 0); maxR = Math.max(maxR, Number(st.reps) || 0); });
  return { best: bestPerfOf(ex, sets, bw), maxW, maxR };
};
function buildPrior(history, bw, beforeTs = Infinity, excludeId = null) {
  const prior = {};
  [...history].filter((h) => h.id !== excludeId && +new Date(h.date) < beforeTs)
    .sort((a, b) => +new Date(a.date) - +new Date(b.date))
    .forEach((h) => (h.exercises || []).forEach((se) => { const ex = EX_BY_KEY[se.key]; if (ex) (prior[se.key] = prior[se.key] || []).push(perfSummary(ex, se.sets, bw)); }));
  return prior;
}
/* Valeur cohérente pour corriger une série suspecte :
   moyenne des séries de cet exo sur 4 mois centrés sur la date de la séance (±2 mois),
   hors séance suspecte ; à défaut, tout l'historique. Si la valeur saisie ressemble à une
   faute de frappe (×10, ÷10…) et que la version corrigée colle à tes habitudes, on la propose. */
const SUGG_WINDOW = 61 * 864e5;
const monthShort = (t) => new Date(t).toLocaleDateString("fr-FR", { month: "short", year: "2-digit" });
export function fixSuggestion(history, session, exKey, setIdx) {
  const ex = EX_BY_KEY[exKey]; if (!ex) return null;
  const ts = session.date ? +new Date(session.date) : Date.now();
  const collect = (win) => {
    const ws = [], rs = [], ss = []; let n = 0;
    history.forEach((h) => {
      if (h.id && h.id === session.id) return;
      if (win && Math.abs(+new Date(h.date) - ts) > SUGG_WINDOW) return;
      const se = h.exercises?.find((e) => e.key === exKey); if (!se) return; n++;
      se.sets.forEach((st) => { if (!setValid(ex, st)) return; if (ex.isTime) ss.push(Number(st.secs)); else { if (Number(st.weight) > 0) ws.push(Number(st.weight)); if (Number(st.reps) > 0) rs.push(Number(st.reps)); } });
    });
    return { ws, rs, ss, n };
  };
  let d = collect(true), label = `moyenne ${monthShort(ts - SUGG_WINDOW)} → ${monthShort(Math.min(Date.now(), ts + SUGG_WINDOW))}`;
  if (d.n < 2) { d = collect(false); label = "moyenne de tout ton historique"; }
  if (!d.n) return null;
  const mean = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const roundTo = (v, step) => Math.max(step, Math.round(v / step) * step);
  const cur = (session.exercises || []).find((e) => e.key === exKey)?.sets?.[setIdx] || {};
  const out = { label, sessions: d.n };
  if (ex.isTime) { const m = mean(d.ss); if (m) out.secs = Math.round(m); return out; }
  const mw = mean(d.ws), mr = mean(d.rs);
  if (mw) {
    const w = Number(cur.weight) || 0;
    const typo = [w / 10, w * 10, w / 100].find((c) => c > 0 && Math.abs(c - mw) / mw <= 0.3);
    out.weight = typo ? roundTo(typo, 0.5) : roundTo(mw, ex.perHand || mw < 25 ? 0.5 : 2.5);
    out.typoW = !!typo;
  }
  if (mr) {
    const rr = Number(cur.reps) || 0;
    const typo = [rr / 10].find((c) => c >= 1 && Math.abs(c - mr) / mr <= 0.4);
    out.reps = typo ? Math.round(typo) : Math.round(mr);
    out.typoR = !!typo;
  }
  return out;
}
/* Durée cohérente : moyenne des séances (≤ 3 h) de la même routine sur ±2 mois, sinon de toutes. */
export function durationSuggestion(history, session) {
  const ts = session.date ? +new Date(session.date) : Date.now();
  const ok = (h) => h.id !== session.id && h.durationSec >= 600 && h.durationSec <= MAX_SESSION_SEC && Math.abs(+new Date(h.date) - ts) <= SUGG_WINDOW;
  let pool = history.filter((h) => ok(h) && session.routineId && h.routineId === session.routineId), label = "moyenne de cette séance sur ±2 mois";
  if (pool.length < 2) { pool = history.filter(ok); label = "moyenne de tes séances sur ±2 mois"; }
  if (!pool.length) return { mins: 60, label: "durée type" };
  const m = pool.reduce((a, h) => a + h.durationSec, 0) / pool.length / 60;
  return { mins: Math.max(5, Math.round(m / 5) * 5), label };
}
/* Anomalies d'une nouvelle séance (avant enregistrement). */
export function sessionAnomalies(session, history, bw) { return checkSessionAgainst(session, buildPrior(history, bw), bw); }
/* Anomalies de tout l'historique : { [sessionId]: [...] } (un seul passage chronologique). */
export function computeAllAnomalies(history, bw) {
  const res = {}, prior = {};
  [...history].sort((a, b) => +new Date(a.date) - +new Date(b.date)).forEach((s) => {
    if (!s.anomalyOk) { const a = checkSessionAgainst(s, prior, bw); if (a.length) res[s.id] = a; }
    (s.exercises || []).forEach((se) => { const ex = EX_BY_KEY[se.key]; if (ex) (prior[se.key] = prior[se.key] || []).push(perfSummary(ex, se.sets, bw)); });
  });
  return res;
}
/* Fin de séance : propose de corriger les anomalies avant d'enregistrer. */
export function AnomalyModal({ session, issues, history, onSave }) {
  // Pré-remplit les champs suspects avec une valeur cohérente (modifiable).
  const sugg = useMemo(() => issues.map((it) => it.type === "duration" ? durationSuggestion(history, session) : fixSuggestion(history, session, it.exKey, it.setIdx)), []);
  const [draft, setDraft] = useState(() => {
    const d = JSON.parse(JSON.stringify(session));
    issues.forEach((it, k) => {
      const sg = sugg[k]; if (!sg || it.type !== "perf") return;
      const st = d.exercises.find((e) => e.key === it.exKey)?.sets[it.setIdx]; if (!st) return;
      if (it.field === "reps" && sg.reps) st.reps = String(sg.reps);
      else if (it.field === "secs" && sg.secs) st.secs = String(sg.secs);
      else if (sg.weight) st.weight = String(sg.weight);
    });
    return d;
  });
  const durIdx = issues.findIndex((it) => it.type === "duration");
  const [mins, setMins] = useState(() => durIdx >= 0 && sugg[durIdx] ? String(sugg[durIdx].mins) : String(Math.round((session.durationSec || 0) / 60)));
  const edit = (ei, si, field, val) => {
    const v = val.replace(",", "."); if (v !== "" && !/^\d*\.?\d*$/.test(v)) return;
    setDraft((d) => ({ ...d, exercises: d.exercises.map((ex, i) => i !== ei ? ex : { ...ex, sets: ex.sets.map((st, j) => j !== si ? st : { ...st, [field]: v }) }) }));
  };
  const save = (keepOriginal) => {
    if (keepOriginal) return onSave({ ...session, anomalyOk: true });
    const out = { ...draft }; const m = Number(mins); if (durIdx >= 0 && m > 0) out.durationSec = Math.round(m * 60);
    onSave(out);
  };
  return (
    <div style={{ ...S.overlay, zIndex: 320 }}>
      <div style={{ ...S.sheet, paddingBottom: "calc(20px + env(safe-area-inset-bottom))" }}>
        <div style={S.sheetHandle} />
        <div style={{ fontSize: 18, fontWeight: 800 }}>⚠️ On vérifie avant d'enregistrer ?</div>
        <div style={{ fontSize: 13.5, opacity: 0.7, margin: "4px 0 12px", lineHeight: 1.45 }}>Ces valeurs sortent de tes habitudes. J'ai pré-rempli une valeur cohérente : ajuste-la si besoin.</div>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10 }}>
          {issues.map((it, k) => {
            const sg = sugg[k];
            if (it.type === "duration") return (
              <div key={k} style={S.anomBox}>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>⏱ {it.msg}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
                  <input inputMode="numeric" value={mins} onChange={(e) => /^\d*$/.test(e.target.value) && setMins(e.target.value)} style={{ ...S.logInput, maxWidth: 110 }} />
                  <span style={{ fontSize: 14 }}>min</span>
                </div>
                <div style={S.suggNote}>💡 Saisi : {fmtDur(session.durationSec)} · proposé : {sg.mins} min ({sg.label})
                  <button style={S.inlineLink} onClick={() => setMins(String(Math.round((session.durationSec || 0) / 60)))}>remettre</button></div>
              </div>);
            const ei = draft.exercises.findIndex((e) => e.key === it.exKey); const ex = EX_BY_KEY[it.exKey];
            const st = draft.exercises[ei]?.sets[it.setIdx]; const orig = session.exercises[ei]?.sets[it.setIdx];
            if (!st) return null;
            return (
              <div key={k} style={S.anomBox}>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>🏋️ {it.msg}</div>
                <div style={{ ...S.setGrid, gridTemplateColumns: ex.isTime ? "1fr" : "minmax(0,1fr) 16px minmax(0,1fr)", marginTop: 10 }}>
                  {ex.isTime ? <input inputMode="decimal" value={st.secs || ""} onChange={(e) => edit(ei, it.setIdx, "secs", e.target.value)} style={S.logInput} placeholder="s" /> : <>
                    <input inputMode="decimal" value={st.weight || ""} onChange={(e) => edit(ei, it.setIdx, "weight", e.target.value)} style={S.logInput} placeholder={isPD(ex, st) ? "lest" : "kg"} />
                    <span style={{ opacity: 0.4, textAlign: "center" }}>×</span>
                    <input inputMode="numeric" value={st.reps || ""} onChange={(e) => edit(ei, it.setIdx, "reps", e.target.value)} style={S.logInput} placeholder="reps" /></>}
                </div>
                {sg && <div style={S.suggNote}>💡 Saisi : {fmtSet(ex, orig)} · {(sg.typoW || sg.typoR) ? "faute de frappe probable → " : ""}proposé : {ex.isTime ? `${sg.secs} s` : it.field === "reps" ? `${sg.reps} reps` : `${sg.weight} kg`} ({sg.label})
                  <button style={S.inlineLink} onClick={() => { edit(ei, it.setIdx, "weight", String(orig.weight || "")); edit(ei, it.setIdx, "reps", String(orig.reps || "")); if (ex.isTime) edit(ei, it.setIdx, "secs", String(orig.secs || "")); }}>remettre</button></div>}
              </div>);
          })}
        </div>
        <button style={{ ...S.btnPrimary, width: "100%", padding: 14, marginTop: 14 }} onClick={() => save(false)}>Enregistrer les valeurs corrigées</button>
        <button style={{ ...S.btnGhost, width: "100%", padding: 13, marginTop: 8 }} onClick={() => save(true)}>Non, mes valeurs d'origine sont justes</button>
      </div>
    </div>
  );
}
