/* =========================================================================
   APEX — Page « Défi de rang »
   Ouverte depuis la fiche d'un rang (bouton « Défi de rang ») ou depuis la
   liste des défis. Montre, pour un muscle, les 10 exercices à valider pour
   passer au rang du dessus, et permet de lancer le défi puis de démarrer une
   séance avec les exercices qui restent à valider.
   Aucune règle ici : tout vient de muscleView() (engine.js).
   ========================================================================= */
import React, { useState } from "react";
import { formatTarget } from "./engine.js";
import { RANK_SETTINGS } from "./config.js";

const pct = (v) => `${Math.round(Math.min(1, v || 0) * 100)} %`;
const fmtDate = (ts) => new Date(ts).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
const GREEN = "#22c55e";

const st = {
  page: { position: "fixed", inset: 0, zIndex: 450, overflowY: "auto", background: "var(--bg,#0d1015)", color: "var(--text,#e8ecf2)",
          fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" },
  wrap: { maxWidth: 560, margin: "0 auto", padding: "calc(12px + env(safe-area-inset-top)) 16px calc(28px + env(safe-area-inset-bottom))" },
  top: { display: "flex", alignItems: "center", gap: 10, marginBottom: 12 },
  back: { background: "var(--ghost,#1c2230)", border: "1px solid var(--border,#2a313d)", color: "inherit", borderRadius: 12,
          padding: "8px 12px", fontWeight: 700, fontSize: 14, cursor: "pointer" },
  chips: { display: "flex", gap: 8, overflowX: "auto", paddingBottom: 6, marginBottom: 12, scrollbarWidth: "none" },
  chip: { flexShrink: 0, borderRadius: 20, padding: "7px 12px", fontSize: 12.5, fontWeight: 700, cursor: "pointer",
          border: "1px solid var(--border,#2a313d)", background: "var(--card,#141921)", color: "inherit", whiteSpace: "nowrap" },
  card: { background: "var(--card,#141921)", border: "1px solid var(--card-border,#1f2530)", borderRadius: 20, padding: 16, marginBottom: 12 },
  hero: { display: "flex", alignItems: "center", justifyContent: "center", gap: 18, textAlign: "center" },
  muted: { fontSize: 12.5, opacity: 0.7, lineHeight: 1.5 },
  ex: { display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 12, background: "var(--inner,#10151d)" },
  bar: { height: 6, borderRadius: 3, background: "rgba(127,127,127,.18)", overflow: "hidden", marginTop: 6 },
  btn: { width: "100%", padding: "14px 16px", borderRadius: 14, border: "none", fontWeight: 800, fontSize: 15, cursor: "pointer", marginTop: 4 },
};

function Bar({ value, color }) {
  return <div style={st.bar}><div style={{ height: "100%", width: pct(value), background: color, transition: "width .3s" }} /></div>;
}

function ExerciseRow({ s, mode, accent }) {
  const done = mode === "attempt" ? s.validated : s.ready;
  return (
    <div style={{ ...st.ex, border: `1px solid ${done ? GREEN + "66" : "transparent"}` }}>
      <div style={{ width: 26, height: 26, borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 14, fontWeight: 900, background: done ? GREEN : "rgba(127,127,127,.15)", color: done ? "#fff" : "inherit" }}>
        {done ? "✓" : ""}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 14 }}>{s.name}</div>
        <div style={{ fontSize: 12.5, opacity: 0.75, marginTop: 2 }}>🎯 {formatTarget(s)}</div>
        {mode === "prep" && <Bar value={s.readiness} color={s.ready ? GREEN : accent} />}
      </div>
      {mode === "prep" && <b style={{ fontSize: 12.5, opacity: 0.8 }}>{pct(s.readiness)}</b>}
      {mode === "attempt" && <b style={{ fontSize: 12, color: done ? GREEN : undefined, opacity: done ? 1 : 0.5 }}>{done ? "Validé" : "À faire"}</b>}
    </div>
  );
}

/* props :
   views, scores : computeAllViews(...)       muscles : [{ key, label }]
   initialMuscle : muscle affiché à l'ouverture (sinon celui le plus avancé)
   RankBadge     : composant d'emblème de l'appli
   onBack(), onStart(muscle), onAbandon(muscle), onTrain(muscle, slots) */
export default function ChallengePage({ views, scores, muscles, initialMuscle, RankBadge, onBack, onStart, onAbandon, onTrain }) {
  const first = initialMuscle && views[initialMuscle] ? initialMuscle
    : (muscles.find((m) => views[m.key]?.attempt) || [...muscles].sort((a, b) => (scores[b.key] || 0) - (scores[a.key] || 0))[0])?.key;
  const [mk, setMk] = useState(first);
  const v = views[mk];
  const label = muscles.find((m) => m.key === mk)?.label || mk;
  const accent = "#7c3aed"; // violet APEX pour les boutons et barres
  const tierText = (t) => (t?.key === "argent" ? "#6b7280" : t?.color); // Argent trop clair sur fond clair

  return (
    <div style={st.page}>
      <div style={st.wrap}>
        <div style={st.top}>
          <button style={st.back} onClick={onBack}>‹ Retour</button>
          <div style={{ fontSize: 20, fontWeight: 900 }}>⚔️ Défi de rang</div>
        </div>

        {/* choix du muscle */}
        <div style={st.chips}>
          {muscles.map((m) => {
            const mv = views[m.key]; const on = m.key === mk;
            const tag = !mv?.ranked ? "NC" : mv.attempt ? `⚔️ ${mv.attempt.count}/10` : mv.canStart ? "✅" : mv.tier.label;
            return (
              <button key={m.key} onClick={() => setMk(m.key)}
                style={{ ...st.chip, ...(on ? { background: accent, color: "#fff", borderColor: accent } : {}) }}>
                {m.label} · <span style={{ opacity: 0.8 }}>{tag}</span>
              </button>
            );
          })}
        </div>

        {v && (
          <>
            {/* rang actuel -> rang visé */}
            <div style={st.card}>
              <div style={st.hero}>
                <div>
                  {v.ranked ? <RankBadge score={scores[mk]} size={72} clickable={false} />
                    : <div style={{ width: 72, height: 72, borderRadius: "50%", border: "2px dashed currentColor", opacity: 0.4, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900 }}>NC</div>}
                  <div style={{ fontWeight: 800, marginTop: 6, color: tierText(v.tier) }}>{v.ranked ? v.tier.label : "Non classé"}</div>
                </div>
                {v.nextTier && <>
                  <div style={{ fontSize: 26, opacity: 0.5 }}>➜</div>
                  <div>
                    <RankBadge score={(v.tierIdx + 1 + 0.01) / 8} tierIdxOverride={v.tierIdx + 1} sub={1} size={72} clickable={false} locked={!v.attempt && !v.canStart} />
                    <div style={{ fontWeight: 800, marginTop: 6, color: tierText(v.nextTier) }}>{v.nextTier.label}</div>
                  </div>
                </>}
              </div>
              <div style={{ textAlign: "center", fontWeight: 700, marginTop: 10 }}>{label}</div>
            </div>

            {/* Non classé */}
            {!v.ranked && (
              <div style={st.card}>
                <div style={{ fontWeight: 800, marginBottom: 6 }}>Pas encore classé</div>
                <div style={st.muted}>Fais au moins <b>{v.eligibility.needExercises} exercices différents</b> qui travaillent ce muscle,
                  chacun sur <b>{v.eligibility.needSessions} séances</b>. Tu entreras alors en Bronze et le premier défi apparaîtra ici.</div>
                <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
                  {v.eligibility.perExercise.slice(0, 8).map((e) => (
                    <div key={e.exKey} style={st.ex}>
                      <span style={{ flex: 1 }}>{e.name}</span>
                      <b style={{ color: e.sessions >= v.eligibility.needSessions ? GREEN : undefined }}>{Math.min(e.sessions, v.eligibility.needSessions)}/{v.eligibility.needSessions} séances</b>
                    </div>
                  ))}
                  {!v.eligibility.perExercise.length && <div style={st.muted}>Aucun exercice enregistré pour ce muscle.</div>}
                </div>
              </div>
            )}

            {v.maxed && <div style={{ ...st.card, textAlign: "center", fontWeight: 800 }}>🔥 Rang maximal atteint. Respect.</div>}

            {/* Défi en cours */}
            {v.ranked && v.attempt && (
              <div style={st.card}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <div style={{ fontWeight: 900, fontSize: 16 }}>Défi en cours</div>
                  <div style={{ fontSize: 13, opacity: 0.75 }}>⏳ {v.attempt.daysLeft} j restants (jusqu'au {fmtDate(v.attempt.expiresAt)})</div>
                </div>
                <div style={{ fontSize: 28, fontWeight: 900, marginTop: 6, color: accent }}>{v.attempt.count}<span style={{ fontSize: 16, opacity: 0.6 }}> / {v.attempt.total} validés</span></div>
                <Bar value={v.attempt.count / v.attempt.total} color={accent} />
                <div style={{ ...st.muted, marginTop: 10 }}>Pour valider un exercice, fais <b>une série</b> qui atteint l'objectif pendant une séance.
                  Il sera validé automatiquement à la fin de la séance. Objectifs calculés pour {v.attempt.bodyweight} kg.</div>
                <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
                  {v.attempt.slots.map((s) => <ExerciseRow key={s.exKey} s={s} mode="attempt" accent={accent} />)}
                </div>
                {v.attempt.count < v.attempt.total && (
                  <button style={{ ...st.btn, marginTop: 14, background: accent, color: "#fff" }}
                    onClick={() => onTrain(mk, v.attempt.slots.filter((s) => !s.validated))}>
                    🏋️ Démarrer une séance défi ({v.attempt.total - v.attempt.count} exos restants)
                  </button>
                )}
                <button style={{ ...st.btn, background: "transparent", color: "inherit", opacity: 0.6, fontWeight: 600, fontSize: 13 }}
                  onClick={() => { if (confirm(`Abandonner le défi ? Tu pourras le retenter dans ${RANK_SETTINGS.RETRY_COOLDOWN_DAYS} jours.`)) onAbandon(mk); }}>
                  Abandonner le défi
                </button>
              </div>
            )}

            {/* Défi pas encore lancé */}
            {v.ranked && !v.attempt && v.next && (
              <div style={st.card}>
                <div style={{ fontWeight: 900, fontSize: 16 }}>
                  {v.canStart ? "✅ Défi débloqué" : v.cooldownUntil ? `⏱️ Nouvelle tentative le ${fmtDate(v.cooldownUntil)}` : "🔒 Défi verrouillé"}
                </div>
                <div style={{ ...st.muted, marginTop: 6 }}>
                  {v.blocked === "no_bodyweight"
                    ? "Renseigne ton poids de corps dans Profil › Réglages : les objectifs en dépendent."
                    : <>Valide ces <b>10 exercices</b> en {RANK_SETTINGS.ATTEMPT_DAYS} jours pour passer <b style={{ color: tierText(v.nextTier) }}>{v.nextTier.label}</b>.
                      Le défi se débloque quand tes séances des {RANK_SETTINGS.RECENT_DAYS} derniers jours atteignent au moins {pct(RANK_SETTINGS.SLOT_READY)} de
                      l'objectif sur {v.next.needReady} exercices (préparation moyenne ≥ {pct(v.next.needAvg)}).</>}
                </div>
                <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
                  <div style={{ ...st.ex, flex: 1, display: "block", textAlign: "center" }}>
                    <div style={{ fontSize: 20, fontWeight: 900 }}>{v.next.readyCount}/{v.next.slots.length}</div>
                    <div style={{ fontSize: 11.5, opacity: 0.65 }}>exos prêts (min. {v.next.needReady})</div>
                  </div>
                  <div style={{ ...st.ex, flex: 1, display: "block", textAlign: "center" }}>
                    <div style={{ fontSize: 20, fontWeight: 900 }}>{pct(v.next.avg)}</div>
                    <div style={{ fontSize: 11.5, opacity: 0.65 }}>préparation (min. {pct(v.next.needAvg)})</div>
                  </div>
                </div>
                <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
                  {v.next.slots.map((s) => <ExerciseRow key={s.exKey} s={s} mode="prep" accent={accent} />)}
                </div>
                <button disabled={!v.canStart} onClick={() => onStart(mk)}
                  style={{ ...st.btn, marginTop: 14, background: v.canStart ? accent : "rgba(127,127,127,.15)",
                           color: v.canStart ? "#fff" : "inherit", opacity: v.canStart ? 1 : 0.6, cursor: v.canStart ? "pointer" : "not-allowed" }}>
                  {v.canStart ? `⚔️ Lancer le défi ${v.nextTier.label}` : "🔒 Entraîne-toi sur ces exercices pour débloquer le défi"}
                </button>
                {!v.canStart && v.blocked === "not_ready" && (
                  <button style={{ ...st.btn, background: "transparent", color: "inherit", border: "1px solid var(--border,#2a313d)", fontSize: 14, marginTop: 8 }}
                    onClick={() => onTrain(mk, v.next.slots.filter((s) => !s.ready), true)}>
                    🏋️ Séance d'entraînement sur les exos pas encore prêts
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
