/* =========================================================================
   APEX — Écran « Défis de rang » (un bloc par muscle)
   Affiche : Non classé + ce qu'il manque / rang actuel + préparation au défi /
   défi en cours (10 exos, validés ou non) / délai avant de retenter.
   Ne contient aucune règle : tout vient de muscleView() (engine.js).
   ========================================================================= */
import React, { useState } from "react";
import { formatTarget } from "./engine.js";
import { RANK_SETTINGS } from "./config.js";

const pct = (v) => `${Math.round(Math.min(1, v || 0) * 100)} %`;
const fmtDate = (ts) => new Date(ts).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });

const st = {
  row: { background: "var(--inner,#10151d)", borderRadius: 12, padding: "10px 12px", cursor: "pointer" },
  head: { display: "flex", alignItems: "center", gap: 10 },
  nc: { width: 34, height: 34, borderRadius: "50%", border: "2px dashed var(--muted-2,#8a92a0)", display: "flex",
        alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 800, opacity: 0.6, flexShrink: 0 },
  sub: { fontSize: 12, opacity: 0.7, marginTop: 2, lineHeight: 1.4 },
  body: { marginTop: 10, display: "grid", gap: 6 },
  slot: { display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, padding: "6px 8px", borderRadius: 8, background: "rgba(255,255,255,.03)" },
  bar: { height: 5, borderRadius: 3, background: "rgba(255,255,255,.08)", overflow: "hidden", marginTop: 4 },
  btn: { marginTop: 8, width: "100%", padding: "10px 12px", borderRadius: 10, border: "none", fontWeight: 800, fontSize: 14, cursor: "pointer" },
  chip: { fontSize: 10.5, padding: "2px 7px", borderRadius: 20, background: "rgba(255,255,255,.07)", opacity: 0.8, whiteSpace: "nowrap" },
};

function Bar({ value, color }) {
  return <div style={st.bar}><div style={{ height: "100%", width: pct(value), background: color, transition: "width .3s" }} /></div>;
}

function statusLine(v) {
  if (!v.ranked) {
    const e = v.eligibility;
    return `Non classé · ${e.qualified}/${e.needExercises} exercices faits sur ${e.needSessions} séances`;
  }
  if (v.maxed) return `${v.tier.label} · rang maximal`;
  if (v.attempt) return `Défi ${v.nextTier.label} en cours · ${v.attempt.count}/${v.attempt.total} · ${v.attempt.daysLeft} j restants`;
  if (v.blocked === "no_bodyweight") return `${v.tier.label} · renseigne ton poids de corps pour voir le défi`;
  if (v.cooldownUntil) return `${v.tier.label} · nouvelle tentative possible le ${fmtDate(v.cooldownUntil)}`;
  if (v.canStart) return `${v.tier.label} · défi ${v.nextTier.label} débloqué ✅`;
  return `${v.tier.label} · préparation au défi ${v.nextTier.label} : ${pct(v.next.avg)} (${v.next.readyCount}/${v.next.needReady} exos prêts)`;
}

function MuscleChallenge({ v, label, RankBadge, score, onStart, onAbandon, onOpen }) {
  const [open, setOpen] = useState(false);
  const accent = v.nextTier?.glow || v.tier?.glow || "#8a92a0";
  return (
    <div style={st.row} onClick={() => (onOpen ? onOpen(v.muscle) : setOpen((o) => !o))}>
      <div style={st.head}>
        {v.ranked && RankBadge ? <RankBadge score={score} size={34} muscleKey={v.muscle} clickable={false} /> : <div style={st.nc}>NC</div>}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>{label}</div>
          <div style={st.sub}>{statusLine(v)}</div>
        </div>
        {v.legacy && <span style={st.chip} title="Rang de l'ancien système, conservé pour mémoire">ancien : {v.legacy.label || v.legacy.tier}</span>}
        <span style={{ opacity: 0.4 }}>{onOpen ? "›" : open ? "▾" : "▸"}</span>
      </div>

      {open && (
        <div style={st.body} onClick={(e) => e.stopPropagation()}>
          {!v.ranked && (
            <>
              <div style={st.sub}>Pour être classé, fais au moins <b>{v.eligibility.needExercises} exercices différents</b> qui
                travaillent ce muscle, chacun sur <b>{v.eligibility.needSessions} séances</b>. Tu entreras alors en Bronze.</div>
              {v.eligibility.perExercise.slice(0, 8).map((e) => (
                <div key={e.exKey} style={st.slot}>
                  <span style={{ flex: 1 }}>{e.name}</span>
                  <b style={{ color: e.sessions >= v.eligibility.needSessions ? "#4ade80" : undefined }}>
                    {Math.min(e.sessions, v.eligibility.needSessions)}/{v.eligibility.needSessions}</b>
                </div>
              ))}
            </>
          )}

          {v.ranked && v.attempt && (
            <>
              <div style={st.sub}>Valide chaque exercice avec <b>une série</b> qui atteint l'objectif, enregistrée avant le
                {" "}{fmtDate(v.attempt.expiresAt)}. Objectifs figés à {v.attempt.bodyweight} kg de poids de corps.</div>
              {v.attempt.slots.map((s) => (
                <div key={s.exKey} style={{ ...st.slot, opacity: s.validated ? 1 : 0.85 }}>
                  <span style={{ width: 18, color: s.validated ? "#4ade80" : "inherit" }}>{s.validated ? "✓" : "○"}</span>
                  <span style={{ flex: 1 }}>{s.name}</span>
                  <span style={{ opacity: 0.75, textAlign: "right" }}>{formatTarget(s)}</span>
                </div>
              ))}
              <button style={{ ...st.btn, background: "transparent", color: "var(--muted-2,#8a92a0)", border: "1px solid currentColor" }}
                onClick={() => { if (confirm("Abandonner le défi ? Tu pourras le retenter dans " + RANK_SETTINGS.RETRY_COOLDOWN_DAYS + " jours.")) onAbandon(v.muscle); }}>
                Abandonner le défi</button>
            </>
          )}

          {v.ranked && !v.attempt && v.next && (
            <>
              <div style={st.sub}>
                Défi de passage {v.tier.label} → <b style={{ color: accent }}>{v.nextTier.label}</b> : 10 exercices à valider en
                {" "}{RANK_SETTINGS.ATTEMPT_DAYS} jours. Il se débloque quand tes séances des {RANK_SETTINGS.RECENT_DAYS} derniers jours
                atteignent {pct(RANK_SETTINGS.SLOT_READY)} de l'objectif sur au moins {v.next.needReady} exercices
                (préparation moyenne ≥ {pct(v.next.needAvg)}).
              </div>
              {v.next.slots.map((s) => (
                <div key={s.exKey} style={{ ...st.slot, display: "block" }}>
                  <div style={{ display: "flex", gap: 8 }}>
                    <span style={{ width: 18, color: s.ready ? "#4ade80" : "inherit" }}>{s.ready ? "●" : "○"}</span>
                    <span style={{ flex: 1 }}>{s.name}</span>
                    <span style={{ opacity: 0.75, textAlign: "right" }}>{formatTarget(s)}</span>
                  </div>
                  <Bar value={s.readiness} color={s.ready ? "#4ade80" : accent} />
                </div>
              ))}
              <button disabled={!v.canStart} onClick={() => onStart(v.muscle)}
                style={{ ...st.btn, background: v.canStart ? accent : "rgba(255,255,255,.06)", color: v.canStart ? "#0b0e13" : "var(--muted-2,#8a92a0)",
                         cursor: v.canStart ? "pointer" : "not-allowed" }}>
                {v.canStart ? `Lancer le défi ${v.nextTier.label}` : v.cooldownUntil ? `Retente le ${fmtDate(v.cooldownUntil)}` : "🔒 Défi verrouillé"}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* views   : résultat de computeAllViews(...).views
   scores  : idem .scores (pour l'emblème)
   muscles : [{ key, label }] dans l'ordre d'affichage */
export default function RankChallenges({ views, scores, muscles, RankBadge, onStart, onAbandon, onOpen, cardStyle, titleStyle }) {
  const order = { in_progress: 0, null: 1, not_ready: 2, cooldown: 3, no_bodyweight: 4, unranked: 5, maxed: 6 };
  const list = muscles.filter((m) => views[m.key])
    .sort((a, b) => (order[views[a.key].blocked] ?? 9) - (order[views[b.key].blocked] ?? 9) || (scores[b.key] || 0) - (scores[a.key] || 0));
  return (
    <section style={cardStyle}>
      <div style={titleStyle}>⚔️ Défis de rang</div>
      <div style={{ ...st.sub, marginBottom: 10 }}>
        On monte d'un seul rang à la fois, en réussissant un défi de 10 exercices propre à chaque muscle.
        Touche un muscle pour ouvrir son défi.
      </div>
      <div style={{ display: "grid", gap: 8 }}>
        {list.map((m) => (
          <MuscleChallenge key={m.key} v={views[m.key]} label={m.label} score={scores[m.key]} RankBadge={RankBadge}
            onStart={onStart} onAbandon={onAbandon} onOpen={onOpen} />
        ))}
      </div>
    </section>
  );
}
