// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { EX_BY_KEY, MUSCLES } from "../data/exercises.jsx";
import { perfToScore, setPerf, setValid } from "./helpers.jsx";

/* ====================== XP / LEVEL SYSTEM ============================= */
/* Chaque série travaillée donne de l'XP au(x) muscle(s) ciblé(s).
   - Bonus PERFORMANCE : plus la perf est élevée (proche du rang Élite), plus
     la série rapporte (×1 à ×3).
   - Bonus RÉGULARITÉ : un multiplicateur global selon le nb de séances sur 28 j.
   - L'XP décroît lentement si le muscle n'est pas retravaillé (demi-vie 45 j),
     avec un plancher : on ne retombe jamais sous une "base acquise".
   - XP RÉTROACTIF : tout l'historique importé compte (calcul à la date réelle). */
export const XP_PER_SET = 10;            // XP de base par série
const XP_HALFLIFE_DAYS = 45;      // demi-vie de la part "fraîcheur" (lente)
const XP_FLOOR_RATIO = 0.55;      // part d'XP qui ne décroît jamais (acquis durable)

// décroissance avec plancher : une partie de l'XP reste acquise pour toujours
function decayXp(xp, lastTs, now = Date.now()) {
  if (!xp || !lastTs) return xp || 0;
  const days = (now - lastTs) / 864e5; if (days <= 0) return xp;
  const floor = xp * XP_FLOOR_RATIO;
  const fading = xp * (1 - XP_FLOOR_RATIO) * Math.pow(0.5, days / XP_HALFLIFE_DAYS);
  return floor + fading;
}
// multiplicateur de performance d'une série (1 à 3 selon la qualité vs le rang)
export function perfMultiplier(ex, set, bw) {
  if (!ex || !bw) return 1;
  const e = setPerf(ex, set, bw);
  if (!e) return 1;
  const score = perfToScore(ex, e, bw);
  return 1 + score * 2;
}
// bonus de régularité : 1.0 à 1.5 selon le nb de séances sur 28 jours
export function regularityMultiplier(history, refTs = Date.now()) {
  const c = history.filter((s) => { const d = (refTs - +new Date(s.date)) / 864e5; return d >= 0 && d <= 28; }).length;
  return 1 + Math.min(0.5, c * 0.05);
}
/* Recalcule TOUTE l'XP par muscle à partir de l'historique complet (rétroactif). */
export function computeXpFromHistory(history, bw, now = Date.now()) {
  const acc = {}, lastTs = {};
  const sorted = [...history].sort((a, b) => +new Date(a.date) - +new Date(b.date));
  sorted.forEach((s) => {
    const ts = +new Date(s.date);
    const reg = regularityMultiplier(sorted, ts);
    const gain = {};
    (s.exercises || []).forEach((se) => {
      const ex = EX_BY_KEY[se.key]; if (!ex) return;
      se.sets.forEach((set) => {
        if (!setValid(ex, set)) return;
        const mult = perfMultiplier(ex, set, bw) * reg;
        Object.entries(ex.muscles).forEach(([mk, w]) => { gain[mk] = (gain[mk] || 0) + XP_PER_SET * w * mult; });
      });
    });
    Object.entries(gain).forEach(([mk, g]) => {
      const prev = acc[mk] ? decayXp(acc[mk], lastTs[mk], ts) : 0;
      acc[mk] = prev + g; lastTs[mk] = ts;
    });
  });
  const out = {};
  MUSCLES.forEach((m) => { out[m.key] = acc[m.key] ? { xp: decayXp(acc[m.key], lastTs[m.key], now), lastTs: lastTs[m.key] } : { xp: 0, lastTs: now }; });
  return out;
}

/* ==================== NIVEAU CUMULATIF (ne baisse jamais) ==============
   Le niveau = somme de l'XP de TOUTES les séances, sans décroissance.
   Calibrage : ~1 h de séance classique (≈18 séries) ≈ 1 niveau,
   donc ~200 h de salle ≈ niveau 200. Le pic est mémorisé (apex_lifetime)
   pour que le niveau ne redescende jamais, même si l'historique est tronqué. */
const XP_PER_LEVEL = 350;
export function sessionXp(session, bw, regMult) {
  let xp = 0;
  (session.exercises || []).forEach((se) => {
    const ex = EX_BY_KEY[se.key]; if (!ex) return;
    (se.sets || []).forEach((set) => { if (setValid(ex, set)) xp += XP_PER_SET * perfMultiplier(ex, set, bw) * regMult; });
  });
  return xp;
}
export function lifetimeXpFromHistory(history, bw) {
  const sorted = [...history].sort((a, b) => +new Date(a.date) - +new Date(b.date));
  return sorted.reduce((acc, s) => acc + sessionXp(s, bw, regularityMultiplier(sorted, +new Date(s.date))), 0);
}
export function levelFromLifetime(xp) {
  const v = Math.max(0, xp || 0);
  const level = 1 + Math.floor(v / XP_PER_LEVEL);
  const into = v - (level - 1) * XP_PER_LEVEL;
  return { level, into, need: XP_PER_LEVEL, pct: into / XP_PER_LEVEL, total: v };
}
