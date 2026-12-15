// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { createContext, useContext, useState, useEffect, useMemo } from "react";
import { EX_BY_KEY } from "../data/exercises.jsx";
import { fmtLoad, isPD, perfToScore, rankProgress, rankRequirement, setValid } from "../lib/helpers.jsx";
import { RankBadge } from "../ranks/RankBadge.jsx";
import { S } from "../styles.js";
import { SUGGESTION_STATUS } from "../lib/exSuggest.js";

/* ===================== RECORDS & BARRE DE RANG PAR EXO ================= */
export const ExoCtx = createContext(null);
/* Pour chaque exo : PR poids (avec ses reps), PR reps (avec son poids), meilleur temps. */
export function computeExStats(history) {
  const out = {};
  (history || []).forEach((s) => (s.exercises || []).forEach((se) => {
    const ex = EX_BY_KEY[se.key]; if (!ex) return;
    const o = out[se.key] || (out[se.key] = { maxW: null, maxR: null, maxS: 0, count: 0 });
    o.count++;
    (se.sets || []).forEach((st) => {
      if (ex.isTime) { const v = Number(st.secs) || 0; if (v > o.maxS) o.maxS = v; return; }
      if (!setValid(ex, st)) return;
      const w = Number(st.weight) || 0, r = Number(st.reps) || 0, pd = isPD(ex, st);
      if (!o.maxW || w > o.maxW.weight || (w === o.maxW.weight && r > o.maxW.reps)) o.maxW = { weight: w, reps: r, pd };
      if (!o.maxR || r > o.maxR.reps || (r === o.maxR.reps && w > o.maxR.weight)) o.maxR = { weight: w, reps: r, pd };
    });
  }));
  return out;
}
/* Étiquette d'un exercice perso (à la place de l'emblème de rang) + état de la proposition. */
export function CustomTag({ ex, compact = false }) {
  const ctx = useContext(ExoCtx);
  const st = SUGGESTION_STATUS[(ctx?.customEx || []).find((c) => c.key === ex?.key)?.suggestion?.status];
  return (
    <span title={st ? st.label : "Exercice perso, non classé"} style={{ display: "inline-flex", alignItems: "center", gap: 4, flexShrink: 0, fontSize: compact ? 10 : 11, fontWeight: 800,
      padding: compact ? "2px 7px" : "4px 9px", borderRadius: 20, color: "#64748b", border: "1.5px solid color-mix(in srgb, #64748b 45%, transparent)" }}>
      PERSO{st ? <span aria-hidden="true">{st.icon}</span> : null}
    </span>
  );
}
/* Logo du rang + PR en poids (× reps) + PR en reps (@ poids). Affiché sur tous les exos. */
export function ExoPR({ exKey, badge = 34, showBadge = true, style }) {
  const ctx = useContext(ExoCtx); const ex = EX_BY_KEY[exKey];
  if (!ex) return null;
  const st = ctx?.exStats?.[exKey];
  const best = ctx?.lifts?.[exKey]?.best1RM || 0;
  const manual = Number(ctx?.prs?.[exKey]) || 0;
  const score = best ? perfToScore(ex, best, ctx?.bw) : 0;
  let prW = st?.maxW || null;
  if (manual && (!prW || manual > prW.weight)) prW = { weight: manual, reps: null, pd: !!ex.bw };
  const chips = [];
  if (ex.isTime) { if (st?.maxS || best) chips.push(<span key="t" style={S.prChip}>⏱ <b>{Math.max(st?.maxS || 0, best)}s</b></span>); }
  else {
    if (prW) chips.push(<span key="w" style={S.prChip} title="Record de charge">🏋️ <b>{fmtLoad(ex, prW)}</b>{prW.reps ? ` × ${prW.reps}` : ""}</span>);
    if (st?.maxR) chips.push(<span key="r" style={S.prChip} title="Record de répétitions">🔁 <b>{st.maxR.reps} reps</b> @ {fmtLoad(ex, st.maxR)}</span>);
  }
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, ...style }}>
      {showBadge && (ex.custom ? <CustomTag ex={ex} compact /> : <RankBadge score={score} size={badge} locked={!best} muscleKey={ex.primary} />)}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4, minWidth: 0 }}>
        {chips.length ? chips : <span style={{ ...S.prChip, opacity: 0.6 }}>Pas encore de PR</span>}
      </div>
    </div>
  );
}
/* Barre de rang d'un exo : palier actuel → palier suivant + requis concret. */
export function ExoRankBar({ exKey, best1RM, style }) {
  const ctx = useContext(ExoCtx); const ex = EX_BY_KEY[exKey];
  if (!ex) return null;
  if (ex.custom) return (
    <div style={{ ...S.rankBarBox, ...style, fontSize: 12, lineHeight: 1.45 }}>
      <b>Exercice perso · non classé.</b> <span style={{ opacity: 0.7 }}>Tes perfs sont suivies mais ne comptent pas pour les rangs tant que l'admin ne l'a pas validé.</span>
    </div>
  );
  const bw = ctx?.bw || 0;
  const best = best1RM != null ? best1RM : (ctx?.lifts?.[exKey]?.best1RM || 0);
  const score = best ? perfToScore(ex, best, bw) : 0;
  const rp = rankProgress(score);
  const req = rankRequirement(ex, best, bw);
  return (
    <div style={{ ...S.rankBarBox, ...style }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, fontSize: 12 }}>
        <span style={{ fontWeight: 800, color: best ? rp.tier.glow : "var(--muted-2,#8a92a0)" }}>{best ? rp.label : "Non classé"}</span>
        {!rp.top && <span style={{ fontWeight: 700, color: rp.nextTier.glow, opacity: 0.9 }}>{req.nextLabel || rp.nextLabel} ›</span>}
      </div>
      <div style={S.track}>
        <div style={{ ...S.trackFill, width: `${Math.round((best ? rp.pct : 0) * 100)}%`, background: `linear-gradient(90deg, ${rp.tier.color}, ${rp.tier.glow})`, boxShadow: `0 0 10px ${rp.tier.glow}55` }} />
      </div>
      <div style={{ fontSize: 11.5, marginTop: 5, lineHeight: 1.4, color: "var(--muted,#cdd4de)" }}>
        {req.top ? req.text : req.nextLabel
          ? <>🎯 Besoin : <b style={{ color: "var(--text,#fff)" }}>{req.text}</b>{req.alt ? <span style={{ opacity: 0.7 }}> (ou {req.alt})</span> : null} pour passer <b>{req.nextLabel}</b></>
          : req.text}
      </div>
    </div>
  );
}
/* Barre animée (from → to, 0..1). */
export function AnimatedBar({ from = 0, to = 0, color = "#ffb55c", delay = 0, thin = false }) {
  const [w, setW] = useState(from);
  useEffect(() => { setW(from); const t = setTimeout(() => setW(to), 250 + delay); return () => clearTimeout(t); }, [from, to]);
  return (
    <div style={{ ...S.track, height: thin ? 6 : 9, marginTop: 6, position: "relative" }}>
      <div style={{ position: "absolute", inset: 0, width: `${Math.round(from * 100)}%`, background: `${color}40`, borderRadius: 99 }} />
      <div style={{ ...S.trackFill, position: "relative", width: `${Math.round(w * 100)}%`, background: `linear-gradient(90deg, ${color}aa, ${color})`, boxShadow: `0 0 10px ${color}66`, transition: "width 1.2s cubic-bezier(.2,.8,.2,1)" }} />
    </div>
  );
}
/* Barre de niveau : si on passe un ou plusieurs niveaux, elle se remplit, repart à 0, puis s'arrête à la nouvelle position. */
export function LevelBar({ from, to, levelsUp, color }) {
  const [stage, setStage] = useState(0);
  useEffect(() => { if (levelsUp > 0) { const t = setTimeout(() => setStage(1), 1300); return () => clearTimeout(t); } }, [levelsUp]);
  if (levelsUp > 0 && stage === 0) return <AnimatedBar from={from} to={1} color={color} />;
  if (levelsUp > 0) return <AnimatedBar key="after" from={0} to={to} color={color} />;
  return <AnimatedBar from={from} to={to} color={color} />;
}
/* Début de séance : choisir la salle ou en créer une nouvelle. */
export function GymPicker({ gyms, routineName, onPick, onAdd, onCancel }) {
  const sorted = useMemo(() => [...gyms].sort((a, b) => (b.lastUsed || 0) - (a.lastUsed || 0)), [gyms]);
  const [sel, setSel] = useState(sorted[0]?.id || null);
  const [adding, setAdding] = useState(gyms.length === 0);
  const [name, setName] = useState("");
  const canStart = adding ? name.trim().length > 0 : !!sel;
  const start = () => {
    if (!canStart) return;
    if (adding) {
      const existing = gyms.find((g) => g.name.toLowerCase() === name.trim().toLowerCase());
      onPick(existing || onAdd(name));
    } else onPick(gyms.find((g) => g.id === sel));
  };
  return (
    <div style={{ ...S.overlay, alignItems: "center", padding: 16, zIndex: 300 }}>
      <div style={{ ...S.card, width: "100%", maxWidth: 420, animation: "popIn .25s ease" }}>
        <div style={{ fontSize: 12, letterSpacing: 1.5, opacity: 0.5, textTransform: "uppercase" }}>Nouvelle séance</div>
        <div style={{ fontSize: 18, fontWeight: 800, margin: "2px 0 4px" }}>📍 Où t'entraînes-tu ?</div>
        <div style={{ fontSize: 13, opacity: 0.65, marginBottom: 12 }}>« {routineName || "Séance"} » sera enregistrée avec cette salle.</div>
        {sorted.length > 0 && (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6, maxHeight: 240, overflowY: "auto" }}>
            {sorted.map((g) => (
              <div key={g.id} onClick={() => { setSel(g.id); setAdding(false); }}
                   style={{ ...S.pickRow, ...(!adding && sel === g.id ? S.pickRowOn : {}) }}>
                <span style={{ fontSize: 18 }}>🏟️</span>
                <span style={{ flex: 1, fontWeight: 600, fontSize: 14 }}>{g.name}</span>
                <span style={{ fontSize: 16, color: !adding && sel === g.id ? "var(--accent,#e0245e)" : "transparent", fontWeight: 800 }}>✓</span>
              </div>
            ))}
          </div>
        )}
        {adding ? (
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && start()}
                 placeholder="Nom de la salle (ex. Basic-Fit Lyon 7)" style={{ ...S.input, marginTop: 10 }} />
        ) : (
          <button style={{ ...S.btnGhost, width: "100%", marginTop: 10, borderStyle: "dashed" }} onClick={() => setAdding(true)}>＋ Nouvelle salle</button>
        )}
        <button style={{ ...S.btnPrimary, width: "100%", padding: 14, marginTop: 12, opacity: canStart ? 1 : 0.45 }} disabled={!canStart} onClick={start}>Commencer la séance</button>
        <button style={{ ...S.btnGhost, width: "100%", padding: 11, marginTop: 8 }} onClick={onCancel}>Annuler</button>
      </div>
    </div>
  );
}

export function ProgressBar({ value, color }) {
  return <div style={{ height: 8, background: "var(--track,#1b1f27)", borderRadius: 99, overflow: "hidden" }}>
    <div style={{ width: `${Math.round(value * 100)}%`, height: "100%", background: `linear-gradient(90deg, ${color}aa, ${color})`, borderRadius: 99, transition: "width .5s cubic-bezier(.2,.8,.2,1)" }} /></div>;
}
/* Mini courbe de progression (1RM dans le temps) */
export function ProgressChart({ points, unit = "kg", onGoToSession }) {
  const [sel, setSel] = useState(null);
  if (!points || points.length < 2) return <div style={{ fontSize: 12.5, opacity: 0.45, padding: "12px 0" }}>Pas encore assez de données pour tracer une courbe (au moins 2 séances).</div>;
  const W = 300, H = 110, pad = 8;
  const xs = points.map((p) => +new Date(p.date));
  const ys = points.map((p) => p.value);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const sx = (x) => pad + ((x - minX) / (maxX - minX || 1)) * (W - 2 * pad);
  const sy = (y) => H - pad - ((y - minY) / (maxY - minY || 1)) * (H - 2 * pad);
  const d = points.map((p, i) => `${i ? "L" : "M"}${sx(+new Date(p.date)).toFixed(1)},${sy(p.value).toFixed(1)}`).join(" ");
  const area = `${d} L${sx(maxX).toFixed(1)},${H - pad} L${sx(minX).toFixed(1)},${H - pad} Z`;
  const pt = sel != null ? points[sel] : null;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", touchAction: "manipulation" }}>
        <defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent,#e0245e)" stopOpacity="0.3" /><stop offset="100%" stopColor="var(--accent,#e0245e)" stopOpacity="0" /></linearGradient></defs>
        <path d={area} fill="url(#pg)" />
        <path d={d} fill="none" stroke="var(--accent,#e0245e)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {pt && <line x1={sx(+new Date(pt.date))} y1={pad} x2={sx(+new Date(pt.date))} y2={H - pad} stroke="var(--accent-glow,#ff5c8a)" strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />}
        {points.map((p, i) => (
          <g key={i} onClick={() => setSel(i === sel ? null : i)} style={{ cursor: "pointer" }}>
            <circle cx={sx(+new Date(p.date))} cy={sy(p.value)} r="11" fill="transparent" />
            <circle cx={sx(+new Date(p.date))} cy={sy(p.value)} r={i === sel ? 5 : 3} fill={i === sel ? "var(--accent-glow,#ff5c8a)" : "var(--accent-glow,#ff5c8a)"} stroke={i === sel ? "var(--text,#fff)" : "none"} strokeWidth="1.5" />
          </g>
        ))}
        <text x={pad} y={12} fontSize="9" fill="#8a92a0">{maxY}{unit ? " " + unit : ""}</text>
        <text x={pad} y={H - 1} fontSize="9" fill="#8a92a0">{minY}{unit ? " " + unit : ""}</text>
      </svg>
      {pt ? (
        <div style={{ marginTop: 8, padding: 12, borderRadius: 12, background: "var(--inner,#10151d)", border: "1px solid var(--card-border,#2a3038)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div style={{ fontWeight: 800, fontSize: 14 }}>{Math.round(pt.value)}{unit ? " " + unit : ""}</div>
            <div style={{ fontSize: 12, opacity: 0.6 }}>{new Date(pt.date).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</div>
          </div>
          <div style={{ fontSize: 12.5, opacity: 0.8, marginTop: 4 }}>
            {pt.secs != null && pt.secs !== undefined && pt.weight == null
              ? `Meilleure série : ${pt.secs} s`
              : (pt.weight != null && pt.reps != null)
                ? `Meilleure série : ${pt.weight} kg × ${pt.reps} rép.`
                : "Détail de série indisponible"}
          </div>
          {onGoToSession && pt.sessionId && (
            <button style={{ ...S.btnGhost, width: "100%", marginTop: 10, fontSize: 13 }} onClick={() => onGoToSession(pt.sessionId)}>
              ✏️ Corriger cette séance →
            </button>
          )}
        </div>
      ) : (
        <div style={{ fontSize: 11, opacity: 0.4, marginTop: 6, textAlign: "center" }}>Touche un point pour voir le détail de la séance.</div>
      )}
    </div>
  );
}
export function Toast({ msg }) { return msg ? <div style={S.toast}>{msg}</div> : null; }
