/* =========================================================================
   APEX — Carte « Défi de rang » (Profil › Rangs)
   Résumé du rang global + accès à la page du défi + groupes musculaires classés.
   ========================================================================= */
import React from "react";

const MUSCLE_LABEL = { pecs: "Pectoraux", dos: "Dos", epaules: "Épaules", biceps: "Biceps", triceps: "Triceps",
  quads: "Quadriceps", ischios: "Ischios", fessiers: "Fessiers", abdos: "Abdos", mollets: "Mollets" };
const pct = (v) => `${Math.round(Math.min(1, v || 0) * 100)} %`;

function statusLine(v) {
  if (!v.ranked) return `Non classé · ${v.eligibility.rankedMuscles}/${v.eligibility.needMuscles} groupes musculaires classés`;
  if (v.maxed) return `${v.tier.label} · rang maximal`;
  if (v.attempt) return `Défi ${v.nextTier.label} en cours · ${v.attempt.count}/${v.attempt.total} réussis`;
  if (v.blocked === "no_bodyweight") return `${v.tier.label} · renseigne ton poids de corps`;
  if (v.cooldownUntil) return `${v.tier.label} · nouvelle tentative le ${new Date(v.cooldownUntil).toLocaleDateString("fr-FR")}`;
  if (v.canStart) return `${v.tier.label} · défi ${v.nextTier.label} débloqué ✅`;
  return `${v.tier.label} · préparation au défi ${v.nextTier.label} : ${pct(v.next.avg)}`;
}

export default function RankChallenges({ view: v, global, RankBadge, onOpen, cardStyle, titleStyle }) {
  return (
    <section style={cardStyle}>
      <div style={titleStyle}>⚔️ Défi de rang</div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 10 }}>
        {v.ranked ? <RankBadge score={global} size={48} clickable={false} />
          : <div style={{ width: 48, height: 48, borderRadius: "50%", border: "2px dashed currentColor", opacity: 0.4, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 12 }}>NC</div>}
        <div style={{ flex: 1, fontSize: 13.5, lineHeight: 1.4 }}>{statusLine(v)}</div>
      </div>
      <button onClick={onOpen}
        style={{ width: "100%", marginTop: 12, padding: 13, borderRadius: 14, border: "none", fontWeight: 800, fontSize: 15, cursor: "pointer",
                 color: "#fff", background: "linear-gradient(135deg, #7c3aed, #a78bfa)" }}>
        {v.attempt ? "Continuer mon défi" : "Voir le défi"}
      </button>
      <div style={{ fontSize: 12, opacity: 0.6, margin: "14px 0 6px" }}>Groupes musculaires classés</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {Object.values(v.eligibility.muscles).map((m) => (
          <span key={m.muscle} style={{ fontSize: 12, padding: "4px 9px", borderRadius: 20, fontWeight: 700,
                 background: m.ok ? "rgba(34,197,94,.15)" : "rgba(127,127,127,.12)", color: m.ok ? "#16a34a" : undefined, opacity: m.ok ? 1 : 0.7 }}>
            {MUSCLE_LABEL[m.muscle]} {m.ok ? "✓" : `${m.qualified}/${m.needExercises}`}
          </span>
        ))}
      </div>
    </section>
  );
}
