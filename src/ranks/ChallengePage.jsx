/* =========================================================================
   APEX — Page « Défi de rang » (rang global)
   Ouverte depuis la fiche du rang (bouton « Défi de rang ») ou Profil › Rangs.
   - montre le défi du rang visé : 10 exercices, un par groupe musculaire ;
   - « Lancer le défi » puis l'utilisateur coche les exercices réussis
     (une série de séance qui atteint l'objectif les coche aussi) ;
   - « Valider mon défi » : 8/10 ou plus = rang supérieur.
   Aucune règle ici : tout vient du moteur (engine.js).
   ========================================================================= */
import React from "react";
import { formatTarget } from "./engine.js";
import { RANK_SETTINGS } from "./config.js";

const pct = (v) => `${Math.round(Math.min(1, v || 0) * 100)} %`;
const fmtDate = (ts) => new Date(ts).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
const GREEN = "#22c55e", ACCENT = "#7c3aed";
const MUSCLE_LABEL = { pecs: "Pectoraux", dos: "Dos", epaules: "Épaules", biceps: "Biceps", triceps: "Triceps",
  quads: "Quadriceps", ischios: "Ischios", fessiers: "Fessiers", abdos: "Abdos", mollets: "Mollets" };
const tierText = (t) => (t?.key === "argent" ? "#6b7280" : t?.color); // Argent trop clair sur fond clair

const st = {
  page: { position: "fixed", inset: 0, zIndex: 450, overflowY: "auto", background: "var(--bg,#0d1015)", color: "var(--text,#e8ecf2)",
          fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" },
  wrap: { maxWidth: 560, margin: "0 auto", padding: "calc(12px + env(safe-area-inset-top)) 16px calc(28px + env(safe-area-inset-bottom))" },
  top: { display: "flex", alignItems: "center", gap: 10, marginBottom: 12 },
  back: { background: "var(--ghost,#1c2230)", border: "1px solid var(--border,#2a313d)", color: "inherit", borderRadius: 12,
          padding: "8px 12px", fontWeight: 700, fontSize: 14, cursor: "pointer" },
  card: { background: "var(--card,#141921)", border: "1px solid var(--card-border,#1f2530)", borderRadius: 20, padding: 16, marginBottom: 12 },
  muted: { fontSize: 12.5, opacity: 0.7, lineHeight: 1.5 },
  ex: { display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 12, background: "var(--inner,#10151d)" },
  tag: { fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.6, opacity: 0.55 },
  bar: { height: 6, borderRadius: 3, background: "rgba(127,127,127,.18)", overflow: "hidden", marginTop: 6 },
  btn: { width: "100%", padding: "14px 16px", borderRadius: 14, border: "none", fontWeight: 800, fontSize: 15, cursor: "pointer", marginTop: 8 },
  stat: { flex: 1, padding: "10px 12px", borderRadius: 12, background: "var(--inner,#10151d)", textAlign: "center" },
};

function Bar({ value, color }) {
  return <div style={st.bar}><div style={{ height: "100%", width: pct(value), background: color, transition: "width .3s" }} /></div>;
}

/* Ligne d'exercice. mode "prep" : préparation ; mode "attempt" : case à cocher. */
function ExerciseRow({ s, mode, onToggle }) {
  const done = mode === "attempt" ? s.success : s.ready;
  const box = (
    <div style={{ width: 30, height: 30, borderRadius: 9, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 16, fontWeight: 900, background: done ? GREEN : "transparent", color: "#fff",
                  border: done ? `2px solid ${GREEN}` : "2px solid rgba(127,127,127,.45)" }}>{done ? "✓" : ""}</div>
  );
  return (
    <div style={{ ...st.ex, border: `1px solid ${done ? GREEN + "66" : "transparent"}`, cursor: mode === "attempt" ? "pointer" : "default" }}
         onClick={mode === "attempt" ? () => onToggle(s.exKey, !s.success) : undefined}
         role={mode === "attempt" ? "checkbox" : undefined} aria-checked={mode === "attempt" ? s.success : undefined}>
      {box}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={st.tag}>{MUSCLE_LABEL[s.muscle] || s.muscle}</div>
        <div style={{ fontWeight: 700, fontSize: 14 }}>{s.name}</div>
        <div style={{ fontSize: 12.5, opacity: 0.8, marginTop: 1 }}>🎯 {formatTarget(s)}</div>
        {mode === "prep" && <Bar value={s.readiness} color={s.ready ? GREEN : ACCENT} />}
        {mode === "attempt" && s.detected && s.success && <div style={{ fontSize: 11, color: GREEN, marginTop: 2 }}>Détecté dans ta séance du {fmtDate(s.detected.at)}</div>}
      </div>
      {mode === "prep" && <b style={{ fontSize: 12.5, opacity: 0.8 }}>{pct(s.readiness)}</b>}
      {mode === "attempt" && <b style={{ fontSize: 12, color: done ? GREEN : undefined, opacity: done ? 1 : 0.5 }}>{done ? "Réussi" : "Pas encore"}</b>}
    </div>
  );
}

/* props :
   view, global : computeAllViews(...).view / .global
   RankBadge    : composant d'emblème de l'appli
   onBack(), onStart(), onMark(exKey, value), onFinish(), onAbandon(), onTrain(slots, practice) */
export default function ChallengePage({ view: v, global, RankBadge, onBack, onStart, onMark, onFinish, onAbandon, onTrain }) {
  const a = v.attempt;
  return (
    <div style={st.page}>
      <div style={st.wrap}>
        <div style={st.top}>
          <button style={st.back} onClick={onBack}>‹ Retour</button>
          <div style={{ fontSize: 20, fontWeight: 900 }}>⚔️ Défi de rang</div>
        </div>

        {/* rang actuel -> rang visé */}
        <div style={st.card}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 18, textAlign: "center" }}>
            <div>
              {v.ranked ? <RankBadge score={global} size={76} clickable={false} />
                : <div style={{ width: 76, height: 76, borderRadius: "50%", border: "2px dashed currentColor", opacity: 0.4, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900 }}>NC</div>}
              <div style={{ fontWeight: 800, marginTop: 6, color: tierText(v.tier) }}>{v.ranked ? v.tier.label : "Non classé"}</div>
            </div>
            {v.nextTier && <>
              <div style={{ fontSize: 26, opacity: 0.5 }}>➜</div>
              <div>
                <RankBadge score={(v.tierIdx + 1.01) / 8} tierIdxOverride={v.tierIdx + 1} sub={1} size={76} clickable={false} locked={!a && !v.canStart} />
                <div style={{ fontWeight: 800, marginTop: 6, color: tierText(v.nextTier) }}>{v.nextTier.label}</div>
              </div>
            </>}
          </div>
          {v.nextTier && <div style={{ ...st.muted, textAlign: "center", marginTop: 10 }}>
            Défi niveau <b style={{ color: tierText(v.nextTier) }}>{v.nextTier.label}</b> : 10 exercices, un par groupe musculaire.
            Réussis-en au moins <b>{RANK_SETTINGS.PASS_MIN}</b> pour monter.
          </div>}
        </div>

        {/* Non classé */}
        {!v.ranked && (
          <div style={st.card}>
            <div style={{ fontWeight: 800, marginBottom: 6 }}>Pas encore classé</div>
            <div style={st.muted}>Pour obtenir un rang, entraîne au moins <b>{v.eligibility.needMuscles} groupes musculaires</b> :
              pour chacun, fais plusieurs exercices différents ({v.eligibility.muscles.pecs.needExercises} en général),
              chacun sur <b>{v.eligibility.muscles.pecs.needSessions} séances</b>. Tu entreras alors en Bronze.</div>
            <div style={{ fontSize: 14, fontWeight: 800, margin: "10px 0 6px" }}>{v.eligibility.rankedMuscles}/{v.eligibility.needMuscles} groupes classés</div>
            <div style={{ display: "grid", gap: 6 }}>
              {Object.values(v.eligibility.muscles).map((m) => (
                <div key={m.muscle} style={st.ex}>
                  <span style={{ flex: 1 }}>{MUSCLE_LABEL[m.muscle]}</span>
                  <b style={{ color: m.ok ? GREEN : undefined }}>{m.ok ? "Classé ✓" : `${m.qualified}/${m.needExercises} exos`}</b>
                </div>
              ))}
            </div>
          </div>
        )}

        {v.maxed && <div style={{ ...st.card, textAlign: "center", fontWeight: 800 }}>🔥 Challenger : rang maximal atteint.</div>}

        {/* Défi lancé : cases à cocher */}
        {v.ranked && a && (
          <div style={st.card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
              <div style={{ fontWeight: 900, fontSize: 16 }}>Défi en cours</div>
              <div style={{ fontSize: 12.5, opacity: 0.75 }}>⏳ jusqu'au {fmtDate(a.expiresAt)} ({a.daysLeft} j)</div>
            </div>
            <div style={{ fontSize: 30, fontWeight: 900, marginTop: 6, color: a.passed ? GREEN : ACCENT }}>
              {a.count}<span style={{ fontSize: 16, opacity: 0.6 }}> / {a.total} réussis</span>
            </div>
            <Bar value={a.count / a.total} color={a.passed ? GREEN : ACCENT} />
            <div style={{ ...st.muted, marginTop: 8 }}>
              Coche chaque exercice que tu as réussi (objectif atteint sur une série). Les séries enregistrées pendant tes séances
              qui atteignent l'objectif sont cochées automatiquement. Il en faut <b>{a.passMin}</b> pour passer {v.nextTier.label}.
            </div>
            <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
              {a.slots.map((s) => <ExerciseRow key={s.exKey} s={s} mode="attempt" onToggle={onMark} />)}
            </div>
            <button style={{ ...st.btn, marginTop: 14, background: a.passed ? GREEN : ACCENT, color: "#fff" }}
              onClick={() => {
                if (a.passed || confirm(`Seulement ${a.count}/${a.total} réussis (il en faut ${a.passMin}).\nValider quand même ? Le défi sera raté et tu pourras le retenter dans ${RANK_SETTINGS.RETRY_COOLDOWN_DAYS} jours.`)) onFinish();
              }}>
              {a.passed ? `🏆 Valider mon défi et passer ${v.nextTier.label}` : `Valider mon défi (${a.count}/${a.total})`}
            </button>
            {a.count < a.total && (
              <button style={{ ...st.btn, background: "transparent", color: "inherit", border: "1px solid var(--border,#2a313d)", fontSize: 14 }}
                onClick={() => onTrain(a.slots.filter((s) => !s.success), false)}>
                🏋️ Démarrer une séance avec les exos restants
              </button>
            )}
            <button style={{ ...st.btn, background: "transparent", color: "inherit", opacity: 0.6, fontWeight: 600, fontSize: 13 }}
              onClick={() => { if (confirm(`Abandonner le défi ? Tu pourras le retenter dans ${RANK_SETTINGS.RETRY_COOLDOWN_DAYS} jours.`)) onAbandon(); }}>
              Abandonner le défi
            </button>
          </div>
        )}

        {/* Défi pas encore lancé */}
        {v.ranked && !a && v.next && (
          <div style={st.card}>
            <div style={{ fontWeight: 900, fontSize: 16 }}>
              {v.canStart ? "✅ Défi débloqué" : v.cooldownUntil ? `⏱️ Nouvelle tentative le ${fmtDate(v.cooldownUntil)}` : "🔒 Défi verrouillé"}
            </div>
            <div style={{ ...st.muted, marginTop: 6 }}>
              {v.blocked === "no_bodyweight"
                ? "Renseigne ton poids de corps dans Profil › Réglages : les objectifs en dépendent."
                : v.canStart ? "Tu es prêt. Lance le défi, puis coche les exercices au fur et à mesure que tu les réussis."
                : <>Le défi se débloque quand tes séances des {RANK_SETTINGS.RECENT_DAYS} derniers jours atteignent au moins {pct(RANK_SETTINGS.SLOT_READY)} de
                  l'objectif sur {v.next.needReady} exercices (préparation moyenne ≥ {pct(v.next.needAvg)}).</>}
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
              <div style={st.stat}><div style={{ fontSize: 20, fontWeight: 900 }}>{v.next.readyCount}/{v.next.slots.length}</div>
                <div style={{ fontSize: 11.5, opacity: 0.65 }}>exos prêts (min. {v.next.needReady})</div></div>
              <div style={st.stat}><div style={{ fontSize: 20, fontWeight: 900 }}>{pct(v.next.avg)}</div>
                <div style={{ fontSize: 11.5, opacity: 0.65 }}>préparation (min. {pct(v.next.needAvg)})</div></div>
            </div>
            <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
              {v.next.slots.map((s) => <ExerciseRow key={s.exKey} s={s} mode="prep" />)}
            </div>
            <button disabled={!v.canStart} onClick={onStart}
              style={{ ...st.btn, marginTop: 14, background: v.canStart ? ACCENT : "rgba(127,127,127,.15)", color: v.canStart ? "#fff" : "inherit",
                       opacity: v.canStart ? 1 : 0.6, cursor: v.canStart ? "pointer" : "not-allowed" }}>
              {v.canStart ? `⚔️ Lancer le défi ${v.nextTier.label}` : "🔒 Entraîne-toi sur ces exercices pour débloquer le défi"}
            </button>
            {v.blocked === "not_ready" && (
              <button style={{ ...st.btn, background: "transparent", color: "inherit", border: "1px solid var(--border,#2a313d)", fontSize: 14 }}
                onClick={() => onTrain(v.next.slots.filter((s) => !s.ready), true)}>
                🏋️ Séance d'entraînement sur les exos pas encore prêts
              </button>
            )}
          </div>
        )}

        {/* historique des tentatives */}
        {v.attempts.length > 0 && (
          <div style={st.card}>
            <div style={{ fontWeight: 800, marginBottom: 8 }}>Mes tentatives</div>
            {[...v.attempts].reverse().slice(0, 6).map((t) => (
              <div key={t.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "4px 0" }}>
                <span>{fmtDate(t.endedAt)} · défi niveau {["", "Argent", "Or", "Platine", "Diamant", "Maître", "Grand Maître", "Challenger"][t.toTier]}</span>
                <b style={{ color: t.result === "success" ? GREEN : undefined, opacity: t.result === "success" ? 1 : 0.6 }}>
                  {t.result === "success" ? `Réussi ${t.succeeded}/${t.total}` : t.result === "abandoned" ? "Abandonné" : `Raté ${t.succeeded}/${t.total}`}
                </b>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
