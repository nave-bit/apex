/* =========================================================================
   APEX — Page « Progression du rang » (rang global) + carte résumé
   Le rang global se débloque avec un nombre d'exercices au niveau du rang
   (ex. 15 exercices niveau Diamant pour être Diamant). Cette page montre où
   on en est, les exercices déjà au niveau et les plus proches d'y arriver.
   Aucune règle ici : tout vient de globalRank() (engine.js).
   ========================================================================= */
import React from "react";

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
  h: { fontWeight: 900, fontSize: 16, marginBottom: 8 },
  muted: { fontSize: 12.5, opacity: 0.7, lineHeight: 1.5 },
  row: { display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 12, background: "var(--inner,#10151d)", cursor: "pointer" },
  bar: { height: 8, borderRadius: 4, background: "rgba(127,127,127,.18)", overflow: "hidden", marginTop: 8 },
  btn: { width: "100%", padding: "13px 16px", borderRadius: 14, border: "none", fontWeight: 800, fontSize: 14.5, cursor: "pointer", marginTop: 10, color: "#fff",
         background: `linear-gradient(135deg, ${ACCENT}, #a78bfa)` },
};

function ExRow({ l, RankBadge, extra, onOpen }) {
  return (
    <div style={st.row} onClick={() => onOpen && onOpen(l.exKey)}>
      <RankBadge score={l.score} size={34} clickable={false} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 13.5 }}>{l.name}</div>
        {extra && <div style={{ fontSize: 12, opacity: 0.75, marginTop: 1 }}>{extra}</div>}
      </div>
      <span style={{ opacity: 0.4 }}>›</span>
    </div>
  );
}

/* props :
   g, score     : globalRank(...) et globalScore(...)
   RankBadge    : composant d'emblème de l'appli
   targetFor(exKey, tierIdx) -> texte « 1RM 80 kg » pour atteindre ce niveau
   onBack(), onOpenExo(exKey), onShowExos(tierIdx) */
export default function RankProgressPage({ g, score, RankBadge, targetFor, onBack, onOpenExo, onShowExos }) {
  const n = g.next;
  return (
    <div style={st.page}>
      <div style={st.wrap}>
        <div style={st.top}>
          <button style={st.back} onClick={onBack}>‹ Retour</button>
          <div style={{ fontSize: 20, fontWeight: 900 }}>📈 Progression du rang</div>
        </div>

        {/* rang actuel -> suivant */}
        <div style={st.card}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 18, textAlign: "center" }}>
            <div>
              {g.ranked ? <RankBadge score={score} size={76} clickable={false} />
                : <div style={{ width: 76, height: 76, borderRadius: "50%", border: "2px dashed currentColor", opacity: 0.4, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900 }}>NC</div>}
              <div style={{ fontWeight: 800, marginTop: 6, color: tierText(g.tier) }}>{g.ranked ? g.tier.label : "Non classé"}</div>
            </div>
            {n && <>
              <div style={{ fontSize: 26, opacity: 0.5 }}>➜</div>
              <div>
                <RankBadge score={(n.tierIdx + 0.01) / 8} tierIdxOverride={n.tierIdx} sub={1} size={76} clickable={false} locked />
                <div style={{ fontWeight: 800, marginTop: 6, color: tierText(n.tier) }}>{n.tier.label}</div>
              </div>
            </>}
          </div>
          {n && (
            <div style={{ marginTop: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={{ fontWeight: 800 }}>Exercices niveau {n.tier.label}</span>
                <span style={{ fontSize: 22, fontWeight: 900, color: ACCENT }}>{n.have}<span style={{ fontSize: 14, opacity: 0.6 }}> / {n.need}</span></span>
              </div>
              <div style={st.bar}><div style={{ height: "100%", width: `${Math.min(100, (n.have / n.need) * 100)}%`, background: ACCENT }} /></div>
              <div style={{ ...st.muted, marginTop: 8 }}>
                Pour passer <b style={{ color: tierText(n.tier) }}>{n.tier.label}</b>, il te faut <b>{n.need} exercices</b> au niveau {n.tier.label} ou plus.
                {n.missing > 0 ? <> Il t'en manque <b>{n.missing}</b>.</> : null}
              </div>
            </div>
          )}
          {g.maxed && <div style={{ textAlign: "center", fontWeight: 800, marginTop: 10 }}>🔥 Challenger : rang maximal atteint.</div>}
        </div>

        {/* Non classé */}
        {!g.ranked && (
          <div style={st.card}>
            <div style={st.h}>Pas encore classé</div>
            <div style={st.muted}>Pour obtenir un rang, entraîne au moins <b>{g.eligibility.needMuscles} groupes musculaires</b> :
              pour chacun, plusieurs exercices différents ({g.eligibility.muscles.pecs.needExercises} en général), chacun sur
              <b> {g.eligibility.muscles.pecs.needSessions} séances</b>.</div>
            <div style={{ fontWeight: 800, margin: "10px 0 6px" }}>{g.eligibility.rankedMuscles}/{g.eligibility.needMuscles} groupes classés</div>
            <div style={{ display: "grid", gap: 6 }}>
              {Object.values(g.eligibility.muscles).map((m) => (
                <div key={m.muscle} style={{ ...st.row, cursor: "default" }}>
                  <span style={{ flex: 1 }}>{MUSCLE_LABEL[m.muscle]}</span>
                  <b style={{ color: m.ok ? GREEN : undefined }}>{m.ok ? "Classé ✓" : `${m.qualified}/${m.needExercises} exos`}</b>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* déjà au niveau */}
        {n && n.atLevel.length > 0 && (
          <div style={st.card}>
            <div style={st.h}>✅ Déjà au niveau {n.tier.label} ({n.atLevel.length})</div>
            <div style={{ display: "grid", gap: 6 }}>
              {n.atLevel.map((l) => <ExRow key={l.exKey} l={l} RankBadge={RankBadge} onOpen={onOpenExo} />)}
            </div>
          </div>
        )}

        {/* les plus proches */}
        {n && n.candidates.length > 0 && (
          <div style={st.card}>
            <div style={st.h}>🎯 Les plus proches du niveau {n.tier.label}</div>
            <div style={{ ...st.muted, marginBottom: 8 }}>Monte ces exercices au niveau {n.tier.label} pour faire grimper ton compteur.</div>
            <div style={{ display: "grid", gap: 6 }}>
              {n.candidates.slice(0, 10).map((l) => (
                <ExRow key={l.exKey} l={l} RankBadge={RankBadge} onOpen={onOpenExo} extra={targetFor ? targetFor(l.exKey, n.tierIdx) : null} />
              ))}
            </div>
          </div>
        )}

        {n && n.pending.length > 0 && (
          <div style={st.card}>
            <div style={st.h}>⏳ Pas encore comptés</div>
            <div style={{ ...st.muted, marginBottom: 8 }}>Ces exercices ont le niveau, mais ne sont faits que sur une séance. Refais-les une fois pour qu'ils comptent.</div>
            <div style={{ display: "grid", gap: 6 }}>
              {n.pending.map((l) => <ExRow key={l.exKey} l={l} RankBadge={RankBadge} onOpen={onOpenExo} />)}
            </div>
          </div>
        )}

        {/* échelle complète */}
        <div style={st.card}>
          <div style={st.h}>Conditions de chaque rang</div>
          <div style={{ display: "grid", gap: 6 }}>
            {g.tiers.slice(1).map((t) => {
              const got = g.ranked && t.tierIdx <= g.tierIdx;
              return (
                <div key={t.tier.key} style={{ ...st.row, cursor: "pointer" }} onClick={() => onShowExos && onShowExos(t.tierIdx)}>
                  <RankBadge score={(t.tierIdx + 0.01) / 8} tierIdxOverride={t.tierIdx} sub={1} size={30} clickable={false} locked={!got} />
                  <span style={{ flex: 1, fontWeight: 700, color: tierText(t.tier) }}>{t.tier.label}</span>
                  <span style={{ fontSize: 12.5, opacity: 0.75 }}>{t.need} exos niveau {t.tier.label}</span>
                  <b style={{ width: 54, textAlign: "right", color: got ? GREEN : undefined }}>{got ? "✓" : `${t.have}/${t.need}`}</b>
                </div>
              );
            })}
          </div>
          {onShowExos && <button style={st.btn} onClick={() => onShowExos(n ? n.tierIdx : g.tierIdx ?? 0)}>Voir mes exercices par rang</button>}
        </div>
      </div>
    </div>
  );
}

/* Carte résumé (Profil › Rangs) : rang global + rangs par muscle (indépendants). */
export function RankSummary({ g, score, muscleScores, muscleLabel, rankLabel, RankBadge, onOpen, cardStyle, titleStyle }) {
  const n = g.next;
  return (
    <section style={cardStyle}>
      <div style={titleStyle}>🏅 Rang global</div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 10 }}>
        {g.ranked ? <RankBadge score={score} size={52} clickable={false} />
          : <div style={{ width: 52, height: 52, borderRadius: "50%", border: "2px dashed currentColor", opacity: 0.4, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 12 }}>NC</div>}
        <div style={{ flex: 1, fontSize: 13.5, lineHeight: 1.45 }}>
          <b style={{ color: tierText(g.tier) }}>{g.ranked ? g.tier.label : "Non classé"}</b><br />
          {n ? <>{n.have}/{n.need} exercices niveau {n.tier.label} pour passer {n.tier.label}</>
            : g.maxed ? "Rang maximal" : `${g.eligibility.rankedMuscles}/${g.eligibility.needMuscles} groupes musculaires classés`}
        </div>
      </div>
      {n && <div style={st.bar}><div style={{ height: "100%", width: `${Math.min(100, (n.have / n.need) * 100)}%`, background: ACCENT }} /></div>}
      <button style={st.btn} onClick={onOpen}>📈 Voir ma progression</button>
      <div style={{ fontSize: 12, opacity: 0.6, margin: "16px 0 8px" }}>Rang par muscle (indépendant du rang global)</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        {Object.values(g.eligibility.muscles).map((m) => {
          const s = muscleScores[m.muscle] || 0;
          return (
            <div key={m.muscle} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px", borderRadius: 10, background: "var(--inner,#10151d)", fontSize: 12.5 }}>
              {s > 0 ? <RankBadge score={s} size={26} muscleKey={m.muscle} clickable={false} /> : <span style={{ width: 26, textAlign: "center", opacity: 0.4, fontSize: 10, fontWeight: 900 }}>NC</span>}
              <span style={{ flex: 1, fontWeight: 600 }}>{muscleLabel(m.muscle)}</span>
              <span style={{ opacity: 0.7, fontSize: 11.5 }}>{s > 0 ? rankLabel(s) : `${m.qualified}/${m.needExercises}`}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
