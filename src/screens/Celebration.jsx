// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { useState, useEffect, useMemo } from "react";
import { AnimatedBar, LevelBar } from "../components/widgets.jsx";
import { EX_BY_KEY } from "../data/exercises.jsx";
import { TIERS } from "../data/tiers.js";
import { RANK_STEP, fmtTime, perfToScore, rankProgress, rankRequirement } from "../lib/helpers.jsx";
import { levelFromLifetime } from "../lib/xp.js";
import { RankBadge } from "../ranks/RankBadge.jsx";
import { S } from "../styles.js";
import { workSetCount } from "../lib/setTypes.js";

/* --------------------- CÉLÉBRATION (fin de séance) ------------------- */
/* Fin de séance : la structure effectuée diffère de la routine → l'utilisateur choisit. */
export function RoutineUpdateModal({ pending, onKeep, onUpdate }) {
  const { session, routine } = pending;
  const oldKeys = (routine.exercises || []).map((e) => e.key);
  const newKeys = (session.exercises || []).map((e) => e.key);
  const added = newKeys.filter((k) => !oldKeys.includes(k)).map((k) => EX_BY_KEY[k]?.name || k);
  const removed = oldKeys.filter((k) => !newKeys.includes(k)).map((k) => EX_BY_KEY[k]?.name || k);
  const setsChanged = (session.exercises || []).filter((se) => {
    const old = (routine.exercises || []).find((e) => e.key === se.key);
    return old && (old.sets || 3) !== workSetCount(se.sets); // échauffements non comptés
  }).map((se) => EX_BY_KEY[se.key]?.name || se.key);
  return (
    <div style={{ ...S.overlay, alignItems: "center", padding: 16, zIndex: 300 }}>
      <div style={{ ...S.card, width: "100%", maxWidth: 420, animation: "popIn .25s ease" }}>
        <div style={{ fontSize: 17, fontWeight: 800, marginBottom: 6 }}>Ta séance a évolué 💪</div>
        <div style={{ fontSize: 13.5, opacity: 0.75, lineHeight: 1.5 }}>
          Ce que tu as fait aujourd'hui diffère de la routine « <b>{routine.name}</b> ». Que veux-tu faire ?
        </div>
        <div style={{ ...S.exoInner, marginTop: 10, fontSize: 12.5, display: "grid", gap: 4 }}>
          {added.length > 0 && <div>➕ Ajouté : <b>{added.join(", ")}</b></div>}
          {removed.length > 0 && <div>➖ Retiré : <b>{removed.join(", ")}</b></div>}
          {setsChanged.length > 0 && <div>🔁 Séries modifiées : <b>{setsChanged.join(", ")}</b></div>}
        </div>
        <button style={{ ...S.btnPrimary, width: "100%", padding: 13, marginTop: 14 }} onClick={onUpdate}>
          Mettre à jour la routine avec la séance du jour
        </button>
        <button style={{ ...S.btnGhost, width: "100%", padding: 12, marginTop: 8 }} onClick={onKeep}>
          Conserver la routine d'origine
        </button>
        <div style={{ fontSize: 11, opacity: 0.5, marginTop: 8, textAlign: "center" }}>Dans les deux cas, la séance du jour est enregistrée dans ton historique.</div>
      </div>
    </div>
  );
}

export function Celebration({ data, onClose }) {
  const [xpShown, setXpShown] = useState(0);
  const [phase, setPhase] = useState(0); // 0 xp, 1 progression, 2 rangs
  useEffect(() => {
    let raf; const start = performance.now(); const dur = 1100;
    const tick = (t) => { const p = Math.min(1, (t - start) / dur); setXpShown(Math.round(data.xp * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(tick); else setTimeout(() => setPhase(1), 250); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [data.xp]);
  useEffect(() => { if (phase === 1) { const t = setTimeout(() => setPhase(2), 1400); return () => clearTimeout(t); } }, [phase]);

  const confetti = useMemo(() => Array.from({ length: 28 }).map((_, i) => {
    const colors = ["#e0245e", "#ffb55c", "#5ce0e0", "#c08bff", "#4ade80", "#f4d03f"];
    const left = Math.random() * 100, delay = Math.random() * 0.5, dur = 1.8 + Math.random() * 1.2;
    return <div key={i} style={{ position: "absolute", top: -20, left: `${left}%`, width: 8, height: 8, background: colors[i % colors.length], borderRadius: 2, animation: `confettiFall ${dur}s linear ${delay}s infinite` }} />;
  }), []);

  const lvB = levelFromLifetime(data.beforeTotal || 0);
  const lvA = levelFromLifetime(data.afterTotal || 0);
  const rkB = rankProgress(data.beforeOverall || 0);
  const rkA = rankProgress(data.afterOverall || 0);
  const rankJump = Math.floor((data.afterOverall || 0) / RANK_STEP) > Math.floor((data.beforeOverall || 0) / RANK_STEP);

  return (
    <div style={{ ...S.overlay, alignItems: "center", justifyContent: "center" }}>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}>{confetti}</div>
      <div style={{ ...S.card, maxWidth: 400, width: "92%", maxHeight: "92vh", overflowY: "auto", textAlign: "center", padding: 22, animation: "popIn .4s cubic-bezier(.2,1.2,.4,1)", position: "relative", zIndex: 1 }}>
        <div style={{ fontSize: 12, letterSpacing: 2, opacity: 0.5, textTransform: "uppercase" }}>Séance terminée</div>
        {(data.gymName || data.durationSec) && <div style={{ fontSize: 12, opacity: 0.6, marginTop: 2 }}>{data.gymName ? `📍 ${data.gymName}` : ""}{data.gymName && data.durationSec ? " · " : ""}{data.durationSec ? `⏱ ${fmtTime(data.durationSec)}` : ""}</div>}
        <div style={{ fontSize: 15, opacity: 0.7, marginTop: 10 }}>Tu as gagné</div>
        <div style={{ fontSize: 46, fontWeight: 900, color: "var(--accent-glow,#ff5c8a)", lineHeight: 1.1, fontVariantNumeric: "tabular-nums" }}>+{xpShown} <span style={{ fontSize: 22 }}>XP</span></div>

        {phase >= 1 && (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10, marginTop: 16, textAlign: "left", animation: "fadeIn .4s ease" }}>
            {/* NIVEAU : l'XP de la séance s'ajoute à l'XP cumulée */}
            <div style={S.celebBlock}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={S.miniLabel}>Niveau</span>
                <span style={{ fontWeight: 900, color: "#ffb55c", fontSize: 18 }}>
                  {data.afterLevel > data.beforeLevel ? <>{data.beforeLevel} <span style={{ opacity: 0.6 }}>→</span> {data.afterLevel} ⬆</> : data.afterLevel}
                </span>
              </div>
              <LevelBar from={lvB.pct} to={lvA.pct} levelsUp={data.afterLevel - data.beforeLevel} color="#ffb55c" />
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, opacity: 0.65, marginTop: 4, fontVariantNumeric: "tabular-nums" }}>
                <span>{Math.round(lvB.total)} + <b style={{ color: "#ffb55c" }}>{data.xp}</b> = {Math.round(lvA.total)} XP</span>
                <span>encore {Math.max(0, Math.ceil(lvA.need - lvA.into))} XP → niv. {lvA.level + 1}</span>
              </div>
            </div>

            {/* RANG GÉNÉRAL */}
            <div style={S.celebBlock}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <RankBadge score={data.afterOverall || 0} size={40} clickable={false} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 6 }}>
                    <span style={{ fontWeight: 800, color: rkA.tier.glow }}>{rkA.label}{rankJump ? " ⬆" : ""}</span>
                    {rkA.nextLabel && <span style={{ fontSize: 11.5, opacity: 0.6 }}>→ {rkA.nextLabel}</span>}
                  </div>
                  <AnimatedBar from={rankJump ? 0 : rkB.pct} to={rkA.pct} color={rkA.tier.glow} />
                  <div style={{ fontSize: 11, opacity: 0.55, marginTop: 3 }}>Rang général · {Math.round(rkA.pct * 100)} % vers le palier suivant</div>
                </div>
              </div>
            </div>

            {/* EXERCICES de la séance */}
            {data.exos && data.exos.length > 0 && (
              <div style={S.celebBlock}>
                <div style={{ ...S.miniLabel, marginBottom: 8 }}>Progression par exercice</div>
                <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10 }}>
                  {data.exos.map((e, i) => {
                    const ex = EX_BY_KEY[e.key];
                    const sB = e.before ? perfToScore(ex, e.before, data.bw) : 0;
                    const sA = e.after ? perfToScore(ex, e.after, data.bw) : 0;
                    const pB = rankProgress(sB), pA = rankProgress(sA);
                    const jumped = Math.floor(sA / RANK_STEP) > Math.floor(sB / RANK_STEP);
                    const req = rankRequirement(ex, e.after, data.bw);
                    const gain = e.after - e.before;
                    return (
                      <div key={e.key} style={{ display: "flex", gap: 10, alignItems: "flex-start", animation: `slideUp .35s ease ${i * 0.08}s both` }}>
                        <RankBadge score={sA} size={34} clickable={false} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                            <span style={{ fontWeight: 700, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ex.name}</span>
                            <span style={{ fontSize: 11.5, fontWeight: 700, color: jumped ? pA.tier.glow : "var(--muted-2,#8a92a0)", flexShrink: 0 }}>{jumped ? `${pB.label} → ${pA.label}` : pA.label}</span>
                          </div>
                          <AnimatedBar from={jumped ? 0 : pB.pct} to={pA.pct} color={pA.tier.glow} delay={i * 80} thin />
                          <div style={{ fontSize: 11, opacity: 0.7, marginTop: 3, lineHeight: 1.35 }}>
                            {gain > 0.4 && e.before > 0 && <span style={{ color: "var(--ok-text,#8fe0b0)", fontWeight: 700 }}>Record +{Math.round(gain)}{ex.isTime ? "s" : " kg"} · </span>}
                            {req.top ? req.text : <>Prochain ({req.nextLabel}) : <b>{req.text}</b></>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {phase >= 2 && data.rankUps && data.rankUps.length > 0 && (
          <div style={{ marginTop: 16, animation: "popIn .4s ease" }}>
            <div style={{ fontSize: 12, letterSpacing: 1, opacity: 0.5, textTransform: "uppercase" }}>Rang supérieur !</div>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 14 }}>
            {data.rankUps.map((r, i) => (
              <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, marginTop: 12,
                                    animation: `popIn .5s cubic-bezier(.2,1.4,.4,1) ${i * 0.25}s both` }}>
                <div style={{ position: "relative" }}>
                  <div style={{ position: "absolute", inset: -10, borderRadius: "50%", background: `radial-gradient(circle, ${r.tier.glow}66, transparent 70%)`,
                                animation: `rankBurst 1.1s ease-out ${i * 0.25}s both`, pointerEvents: "none" }} />
                  <div style={{ animation: `rankReveal .8s cubic-bezier(.2,1.3,.4,1) ${i * 0.25}s both` }}>
                    <RankBadge score={(r.tierIdx + 0.5) / TIERS.length} size={64} clickable={false} />
                  </div>
                </div>
                <span style={{ fontWeight: 800, fontSize: 14, color: r.tier.glow }}>{r.tier.label}</span>
                <span style={{ fontSize: 11.5, opacity: 0.7 }}>{r.muscle}</span>
              </div>
            ))}
            </div>
          </div>
        )}

        <button style={{ ...S.btnPrimary, width: "100%", padding: 14, marginTop: 20, fontSize: 15 }} onClick={onClose}>Continuer</button>
      </div>
    </div>
  );
}
