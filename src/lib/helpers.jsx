// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { useState, useMemo } from "react";
import { EXERCISES, EX_BY_KEY, exEliteRatio } from "../data/exercises.jsx";
import { TIERS, scoreToRank } from "../data/tiers.js";
import { RankBadge } from "../ranks/RankBadge.jsx";
import { S } from "../styles.js";
import { isWarmup } from "./setTypes.js";

/* --------------------------- HELPERS ---------------------------------- */
/* CORRECTION POIDS DE CORPS
   Avant : objectif = eliteRatio × poids de corps (linéaire). Or la force ne grandit pas
   proportionnellement au poids (elle suit plutôt la surface des muscles ≈ poids^(2/3),
   même principe que les coefficients Wilks / DOTS en force athlétique).
   Résultat : trop dur pour les lourds, trop facile pour les légers.
   Maintenant : on utilise un "poids de référence" effectif
       effBw = REF × (poids / REF)^EXP
   -> à REF kg rien ne change ; un 60 kg doit soulever un peu plus que 60/75 de la barre
      d'un 75 kg, un 110 kg nettement moins que 110/75. */
const RANK_REF_BW = 75;        // poids de calibrage des eliteRatio (kg)
const RANK_BW_EXP = 0.3;       // 1 = ancien système linéaire ; plus c'est bas, plus les lourds sont avantagés
function effBw(bw) {
  const b = Math.max(35, Math.min(200, Number(bw) || 0));
  return RANK_REF_BW * Math.pow(b / RANK_REF_BW, RANK_BW_EXP);
}
/* Performance (unités de setPerf) qui vaut le score 1 (sommet) pour cet exo et ce poids. */
export function rankTop(ex, bw) {
  if (!ex || ex.custom) return 0; // exo perso : jamais classé (voir installCustomExercises)
  if (ex.isTime) return ex.eliteSeconds;
  if (!bw) return 0;
  const e = effBw(bw);
  if (ex.bw) {
    // exos au poids du corps : setPerf renvoie le LEST. On normalise la charge TOTALE
    // (corps + lest) puis on retire le poids réel -> les lourds ne sont plus pénalisés
    // de devoir soulever leur propre masse.
    const r = exEliteRatio(ex);
    const total = (1 + r) * e;
    return Math.max(0.15 * r * e, total - Number(bw));
  }
  return exEliteRatio(ex) * e;
}
/* Rang d'un exercice calé sur les niveaux de Strength Level (strengthlevel.fr).
   eliteRatio = niveau « Élite » du site (1RM, homme de 75 kg) = entrée en Challenger.
   RANK_LEVELS[i] = part du niveau Élite qu'il faut pour ENTRER dans le rang i :
     Bronze 0 · Argent 35 % (Débutant) · Or 49 % (Novice) · Platine 64 % (Intermédiaire)
     Diamant 72 % · Maître 81 % (Avancé) · Grand Maître 90 % · Challenger 100 % (Élite).
   Le « score » (0..1) reste découpé en 8 parts égales pour l'affichage : on convertit
   la part du niveau Élite en score par interpolation. Challenger 3 = 120 % du niveau Élite. */
const RANK_LEVELS = [0, 0.35, 0.49, 0.64, 0.72, 0.81, 0.90, 1.0, 1.2];
function ratioToScore(ratio) {
  const r = Math.max(0, ratio), n = RANK_LEVELS.length - 1;
  if (r >= RANK_LEVELS[n]) return 1;
  let i = 0; while (r >= RANK_LEVELS[i + 1]) i++;
  return (i + (r - RANK_LEVELS[i]) / (RANK_LEVELS[i + 1] - RANK_LEVELS[i])) / n;
}
export function scoreToRatio(score) {
  const n = RANK_LEVELS.length - 1, x = Math.max(0, Math.min(1, score)) * n;
  const i = Math.min(n - 1, Math.floor(x));
  return RANK_LEVELS[i] + (x - i) * (RANK_LEVELS[i + 1] - RANK_LEVELS[i]);
}
export function perfToScore(ex, best1RM, bw) {
  if (!best1RM || !bw) return 0;
  const target = rankTop(ex, bw); if (target <= 0) return 0;
  return ratioToScore(best1RM / target);
}
function estimate1RM(weight, reps) {
  const w = Number(weight), r = Number(reps); if (!w || !r) return 0;
  if (r === 1) return Math.round(w); return Math.round(w * (1 + r / 30));
}
/* ----------------------- POIDS DU CORPS (PD) -------------------------- */
/* Une série est "PD" si l'exo est au poids du corps par nature (tractions, dips…)
   ou si l'utilisateur l'a signalé (set.pd). Le poids saisi devient alors un LEST
   (0 / vide = poids du corps seul). */
export const isPD = (ex, set) => !!(ex?.bw || set?.pd);
/* Performance d'une série (1RM estimé en kg, ou secondes pour les exos chronométrés).
   - exo bw natif : on renvoie la part "lest" du 1RM (convention de perfToScore qui rajoute bw).
   - exo signalé PD : charge = poids du corps + lest. */
export function setPerf(ex, set, bw) {
  if (!ex || !set || isWarmup(set)) return 0; // l'échauffement ne compte pas dans les performances
  if (ex.isTime) return Number(set.secs) || 0;
  const r = Number(set.reps); if (!r) return 0;
  const w = Number(set.weight) || 0;
  if (isPD(ex, set)) {
    const body = Number(bw) || 0;
    if (!body) return ex.bw && w ? estimate1RM(w, r) : 0;
    const total = estimate1RM(body + w, r);
    return ex.bw ? Math.max(0.5, total - body) : total;
  }
  return w ? estimate1RM(w, r) : 0;
}
// Série « de travail » remplie. Les échauffements sont exclus de toutes les performances (records, XP, volume…).
export const setValid = (ex, set) => !isWarmup(set) && !!(ex?.isTime ? Number(set?.secs) : (Number(set?.reps) && (Number(set?.weight) || isPD(ex, set))));
export const fmtLoad = (ex, set) => isPD(ex, set) ? (Number(set?.weight) ? `PD+${set.weight}kg` : "PD") : `${set?.weight || "—"}kg`;
export const fmtSet = (ex, set) => ex?.isTime ? `${set.secs}s` : `${fmtLoad(ex, set)} × ${set.reps || "—"}`;
export const bestPerfOf = (ex, sets, bw) => (sets || []).reduce((b, s) => Math.max(b, setPerf(ex, s, bw)), 0);
/* Affichage d'un 1RM stocké (pour les exos bw natifs, c'est un lest). */
export const fmt1RM = (ex, v) => !v ? "—" : ex?.isTime ? `${Math.round(v)}s` : ex?.bw ? (v >= 1 ? `PD + ${Math.round(v)} kg` : "PD") : `${Math.round(v)} kg`;

/* Progression à l'intérieur d'un palier (3 paliers par rang). */
export const RANK_STEP = 1 / (TIERS.length * 3);
export function rankProgress(score) {
  const s = Math.max(0, Math.min(0.9999, score || 0));
  const total = TIERS.length * 3;
  const idx = Math.min(total - 1, Math.floor(s / RANK_STEP + 1e-9)); // palier courant (0..26)
  const at = (i) => ({ tier: TIERS[Math.floor(i / 3)], tierIdx: Math.floor(i / 3), sub: (i % 3) + 1 });
  const cur = at(idx), top = idx >= total - 1, nx = at(Math.min(total - 1, idx + 1));
  const pct = top ? 1 : Math.max(0, Math.min(1, s / RANK_STEP - idx));
  return { ...cur, within: pct, pct, label: `${cur.tier.label} ${cur.sub}`, nextLabel: top ? null : `${nx.tier.label} ${nx.sub}`, nextTier: nx.tier, top };
}
/* Barème : ce qu'il faut pour ENTRER dans chaque rang (palier 1) sur un exo, à un poids de corps donné.
   Sert de vérificateur de calibrage (Profil › Rangs › Barème). */
function rankTable(ex, bw) {
  return TIERS.map((t, i) => {
    const score = i / TIERS.length + 1e-6;
    if (i === 0) return { tier: t, text: "Dès la 1re perf" };
    if (ex.isTime) return { tier: t, text: `${Math.ceil(scoreToRatio(score) * ex.eliteSeconds)} s` };
    if (!bw) return { tier: t, text: "—" };
    if (ex.bw) {
      const lest = scoreToRatio(score) * rankTop(ex, bw);
      const reps = Math.max(1, Math.ceil(30 * lest / bw));
      return { tier: t, text: `${reps} reps au PDC`, alt: `ou PDC + ${Math.ceil(lest)} kg × 1` };
    }
    const kg = Math.ceil(scoreToRatio(score) * rankTop(ex, bw) * 2) / 2;
    return { tier: t, text: `${kg} kg${ex.perHand ? "/main" : ""} × 1`, alt: `ou ${Math.ceil(kg / (1 + 8 / 30) * 2) / 2} kg × 8` };
  });
}
export function RankScale({ bw }) {
  const main = useMemo(() => EXERCISES.filter((e) => !e.extra && !e.custom && !String(e.key).startsWith("fr_")), []);
  const [key, setKey] = useState("bench");
  const ex = EX_BY_KEY[key] || main[0];
  return (
    <section style={S.card}>
      <div style={S.cardTitle}>📏 Barème des rangs</div>
      <div style={{ fontSize: 12.5, opacity: 0.65, marginTop: 2 }}>Ce qu'il faut pour entrer dans chaque rang{bw ? ` à ${bw} kg de poids de corps` : ""}.</div>
      <select value={key} onChange={(e) => setKey(e.target.value)} style={{ ...S.input, marginTop: 10 }}>
        {main.map((e) => <option key={e.key} value={e.key}>{e.name}{e.bw ? " (PDC)" : ""}</option>)}
      </select>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6, marginTop: 10 }}>
        {rankTable(ex, bw).map((row, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 8px", borderRadius: 10, background: "var(--inner,#10151d)" }}>
            <RankBadge score={(i + 0.1) / TIERS.length} size={26} clickable={false} />
            <span style={{ fontWeight: 800, color: row.tier.glow, width: 96, flexShrink: 0, fontSize: 13 }}>{row.tier.label}</span>
            <span style={{ flex: 1, minWidth: 0, fontSize: 13 }}><b>{row.text}</b>{row.alt && <span style={{ opacity: 0.6 }}> · {row.alt}</span>}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
if (typeof window !== "undefined") window.__apexRankTable = (key, bw) => rankTable(EX_BY_KEY[key], bw).map((r) => `${r.tier.label}: ${r.text}${r.alt ? " (" + r.alt + ")" : ""}`);
/* Texte concret du requis pour passer au palier suivant sur un exo :
   ex. « 20 kg × 1 rep (ou 16 kg × 8) ». */
export function rankRequirement(ex, best1RM, bw) {
  const t = nextRankTarget(ex, best1RM, bw);
  if (!t) return { text: "Renseigne ton poids de corps (Profil) pour calculer le requis.", top: false };
  if (t.top) return { text: "Rang maximal atteint 🔥", top: true };
  const up = (x) => Math.ceil(x * 2) / 2; // arrondi au 0,5 kg supérieur
  const unit = ex.perHand ? " kg/main" : " kg";
  let main, alt = null;
  if (ex.isTime) main = `tenir ${t.target1RM} s`;
  else if (ex.bw) {
    const total = (Number(bw) || 0) + t.target1RM; // charge totale (corps + lest) à soulever
    const repsPD = bw ? Math.max(1, Math.ceil(30 * (total / bw - 1))) : null;
    if (t.target1RM <= 0.5) main = `${repsPD || 1} rep${(repsPD || 1) > 1 ? "s" : ""} au poids du corps`;
    else {
      main = `PD + ${up(t.target1RM)} kg × 1 rep`;
      if (repsPD && repsPD <= 30) alt = `${repsPD} reps au poids du corps`;
    }
  } else {
    main = `${up(t.target1RM)}${unit} × 1 rep`;
    const w8 = up(t.target1RM / (1 + 8 / 30));
    if (w8 > 0) alt = `${w8}${unit} × 8`;
  }
  return { text: main, alt, nextLabel: t.nextLabel, target1RM: t.target1RM, top: false };
}
/* Que faut-il pour atteindre le prochain rang sur un exo ?
   Renvoie la charge 1RM cible et un texte d'explication. */
export function nextRankTarget(ex, best1RM, bw) {
  if (!bw) return null;
  const cur = best1RM ? perfToScore(ex, best1RM, bw) : 0;
  const perTier = 1 / TIERS.length;
  // score du palier suivant (sous-niveau supérieur, ou tier suivant)
  const step = perTier / 3, total = TIERS.length * 3;
  const idx = cur <= 0 ? 0 : Math.min(total - 1, Math.floor(cur / step + 1e-9));
  if (cur > 0 && idx >= total - 1) return { top: true };
  const nextScore = Math.min(0.9999, (idx + 1) * step + 1e-6);
  // inverse de perfToScore pour trouver la charge cible
  let target1RM;
  if (ex.isTime) target1RM = Math.ceil(scoreToRatio(nextScore) * ex.eliteSeconds);
  else target1RM = Math.ceil(scoreToRatio(nextScore) * rankTop(ex, bw));
  const nr = scoreToRank(nextScore);
  return { top: false, target1RM, nextLabel: `${nr.tier.label} ${nr.sub}`, isTime: ex.isTime,
    delta: best1RM ? Math.max(0, target1RM - best1RM) : target1RM };
}
export function suggestNext(ex, lastSets) {
  if (!lastSets?.length) return null;
  const valid = lastSets.filter((s) => Number(s.weight) && Number(s.reps)); if (!valid.length) return null;
  const top = valid.reduce((a, b) => (Number(b.weight) > Number(a.weight) ? b : a));
  const w = Number(top.weight), r = Number(top.reps);
  if (r >= 8) return { weight: Math.round((w + (ex.perHand ? 2 : 2.5)) * 2) / 2, reps: 8, reason: `Tu avais ${w}kg × ${r}, tente plus lourd` };
  return { weight: w, reps: Math.min(r + 1, 8), reason: `Vise une rep de plus qu'à ${w}kg × ${r}` };
}
export const uid = () => Math.random().toString(36).slice(2, 9);
export function fmtTime(sec) { const m = Math.floor(sec / 60), s = Math.round(sec % 60); return `${m}:${String(s).padStart(2, "0")}`; }
