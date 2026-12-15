// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { useContext, useState } from "react";
import { Seg } from "../components/Nav.jsx";
import { ExoThumb } from "../components/ui.jsx";
import { ExoCtx, ExoRankBar, ProgressChart } from "../components/widgets.jsx";
import { SUGGESTION_STATUS, sendExerciseSuggestion, suggestionMailto } from "../lib/exSuggest.js";
import { EXERCISES, EX_BY_KEY, LOAD_TYPES, LoadTag, MUSCLES, VariantPicker, muscleLabel, zoneOf } from "../data/exercises.jsx";
import { fmt1RM, fmtLoad, fmtSet, perfToScore, rankProgress, setPerf, setValid } from "../lib/helpers.jsx";
import { fmtKg, goalStatus } from "../lib/training.jsx";
import { RankBadge } from "../ranks/RankBadge.jsx";
import { GoalCard, GoalEditor } from "./Home.jsx";
import { ExoByMuscle, ExoForm, PRInput } from "./Ranks.jsx";
import { S } from "../styles.js";
import { setLabel } from "../lib/setTypes.js";

/* --------------------------- EXERCICES (hub) ------------------------- */
/* ------------------------------ SUGGESTION ------------------------------ */
/* Envoie une suggestion par e-mail : ouvre l'application mail de l'appareil avec le message prêt
   (l'appli n'a pas de serveur d'envoi). Adresse et copie du message en secours. */
import { SUGGESTION_EMAIL } from "../lib/exSuggest.js";
export function SuggestionTab({ profile, account, flash }) {
  const [kind, setKind] = useState("idee");
  const [text, setText] = useState("");
  const [sentOnce, setSentOnce] = useState(false);
  const kinds = [["idee", "💡 Idée"], ["bug", "🐞 Bug"], ["exo", "🏋️ Exercice manquant"], ["autre", "💬 Autre"]];
  const label = kinds.find((k) => k[0] === kind)?.[1].replace(/^\S+\s/, "") || "Suggestion";
  const subject = `[APEX] ${label}${profile?.pseudo ? ` — ${profile.pseudo}` : ""}`;
  const body = `${text.trim()}\n\n—\nPseudo : ${profile?.pseudo || "—"}${account?.email ? `\nCompte : ${account.email}` : ""}\nAppareil : ${typeof navigator !== "undefined" ? navigator.userAgent : ""}`;
  const href = `mailto:${SUGGESTION_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const ok = text.trim().length >= 5;
  const copy = async () => {
    try { await navigator.clipboard.writeText(`À : ${SUGGESTION_EMAIL}\nObjet : ${subject}\n\n${body}`); flash && flash("Message copié ✓"); }
    catch { flash && flash(`Écris-nous à ${SUGGESTION_EMAIL}`); }
  };
  return (
    <section style={S.card}>
      <div style={S.cardTitle}>💡 Une idée, un bug ?</div>
      <div style={{ fontSize: 13, opacity: 0.7, marginTop: 4, lineHeight: 1.5 }}>Dis-nous ce qu'on peut améliorer. Ton message est envoyé à l'équipe APEX ({SUGGESTION_EMAIL}).</div>
      <div className="apx-chips" style={S.chipScroll}>
        {kinds.map(([k, l]) => <button key={k} onClick={() => setKind(k)} style={{ ...S.chipBtn, ...(kind === k ? S.chipBtnOn : {}) }}>{l}</button>)}
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 3000))} rows={6}
        placeholder={kind === "bug" ? "Que s'est-il passé ? Sur quel écran ?" : kind === "exo" ? "Quel exercice manque ? (nom, matériel…)" : "Ton idée en quelques mots…"}
        style={{ ...S.input, marginTop: 12, minHeight: 130, resize: "vertical", fontFamily: "inherit", lineHeight: 1.5 }} />
      <div style={{ fontSize: 11, opacity: 0.45, textAlign: "right", marginTop: 4 }}>{text.length}/3000</div>
      <a href={ok ? href : undefined} onClick={(e) => { if (!ok) { e.preventDefault(); flash && flash("Écris quelques mots d'abord"); return; } setSentOnce(true); }}
        style={{ ...S.btnPrimary, display: "block", textAlign: "center", textDecoration: "none", marginTop: 10, padding: 14, opacity: ok ? 1 : 0.5 }}>
        ✉️ Envoyer ma suggestion
      </a>
      {sentOnce && <div style={{ fontSize: 12.5, opacity: 0.75, marginTop: 10, lineHeight: 1.5 }}>
        Ton application mail s'est ouverte avec le message prêt : il ne reste qu'à appuyer sur Envoyer. Rien ne s'est ouvert ?
        <button onClick={copy} style={{ ...S.linkBtn, marginLeft: 4 }}>Copier le message</button> et envoie-le à <b>{SUGGESTION_EMAIL}</b>.
      </div>}
    </section>
  );
}

export function ExosHub({ sub, setSub, exoProps, bestProps, onOpen }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
      <Seg items={[["catalogue", "Catalogue"], ["best", "🏆 Meilleures perfs"]]} value={sub} onChange={setSub} />
      {sub === "catalogue" && <ExoByMuscle {...exoProps} onOpen={onOpen} />}
      {sub === "best" && <BestPerfs {...bestProps} onOpen={onOpen} />}
    </div>
  );
}

/* ------------------------- MEILLEURES PERFS -------------------------- */
function BestPerfs({ lifts, bw, muscleScores, exStats, history, onOpen }) {
  const scored = EXERCISES.filter((e) => lifts[e.key]?.best1RM > 0).map((e) => ({ ex: e, score: perfToScore(e, lifts[e.key].best1RM, bw) })).sort((a, b) => b.score - a.score);
  if (!scored.length) return <div style={{ ...S.card, textAlign: "center", padding: 28, opacity: 0.65 }}>Termine une séance (ou saisis une perf dans le Catalogue) pour voir tes meilleures performances ici.</div>;
  const Row = ({ ex, score, big }) => {
    const p = rankProgress(score); const st = exStats[ex.key];
    return (
      <button onClick={() => onOpen(ex.key)} style={S.bestRow}>
        <RankBadge score={score} size={big ? 44 : 34} clickable={false} />
        <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
          <div style={{ fontWeight: 700, fontSize: 14, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{ex.name}</div>
          <div style={{ fontSize: 11.5, opacity: 0.65 }}>
            {ex.isTime ? `${Math.round(lifts[ex.key].best1RM)} s` : st?.maxW ? `${fmtLoad(ex, st.maxW)} × ${st.maxW.reps}` : `1RM ${fmt1RM(ex, lifts[ex.key].best1RM)}`}
            {!ex.isTime && <> · 1RM {fmt1RM(ex, lifts[ex.key].best1RM)}</>}
          </div>
        </div>
        <span style={{ fontSize: 12, fontWeight: 800, color: p.tier.glow, flexShrink: 0 }}>{p.label}</span>
        <span style={{ opacity: 0.35, fontSize: 18 }}>›</span>
      </button>
    );
  };
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
      <section style={{ ...S.card, ...S.heroCard }}>
        <div style={S.miniLabel}>Ton podium</div>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8, marginTop: 10 }}>
          {scored.slice(0, 3).map((x, i) => <div key={x.ex.key} style={{ display: "flex", alignItems: "center", gap: 8 }}><span style={{ fontSize: 20, width: 26 }}>{["🥇", "🥈", "🥉"][i]}</span><div style={{ flex: 1, minWidth: 0 }}><Row {...x} big /></div></div>)}
        </div>
      </section>
      {MUSCLES.map((m) => {
        const list = scored.filter((x) => x.ex.primary === m.key).slice(0, 5);
        if (!list.length) return null;
        const ms = muscleScores[m.key] || 0;
        return (
          <section key={m.key} style={S.card}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
              <RankBadge score={ms} size={30} muscleKey={m.key} />
              <div style={{ flex: 1, fontWeight: 800, fontSize: 16 }}>{m.label}</div>
              <span style={{ fontSize: 12, fontWeight: 700, color: rankProgress(ms).tier.glow }}>{rankProgress(ms).label}</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6 }}>{list.map((x) => <Row key={x.ex.key} {...x} />)}</div>
          </section>
        );
      })}
    </div>
  );
}

/* ---------------------------- FICHE EXO ------------------------------ */
export function ExoDetail({ exKey, history, lifts, prs, bw, exStats, anomalies, goals = [], onAddGoal, onRemoveGoal, stagnation = {}, setBestLift, setPR, progressionFor, weightHistoryFor, exPhotos, onSetPhoto, onGoToSession, onClose, flash }) {
  const ex = EX_BY_KEY[exKey];
  const [sel, setSel] = useState(null);
  const [manual, setManual] = useState(false);
  const [shown, setShown] = useState(5); // 5 dernières performances, puis « Voir plus »
  const [goalEdit, setGoalEdit] = useState(false);
  if (!ex) return null;
  const rec = lifts[exKey];
  const st = exStats[exKey];
  const perfs = history.filter((s) => s.exercises?.some((e) => e.key === exKey)).map((s) => {
    const se = s.exercises.find((e) => e.key === exKey);
    let best = 0, bestSet = null; se.sets.forEach((x) => { const v = setPerf(ex, x, bw); if (v > best) { best = v; bestSet = x; } });
    const flagged = (anomalies[s.id] || []).some((a) => a.exKey === exKey);
    return { id: s.id, date: s.date, gymName: s.gymName, name: s.name, sets: se.sets.filter((x) => setValid(ex, x)), best, bestSet, flagged };
  }).filter((p) => p.sets.length);
  const top = perfs.reduce((a, b) => (b.best > (a?.best || 0) ? b : a), null);
  const fmtD = (d) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
  const go = (id) => { onClose(); onGoToSession(id); };
  const manualPR = Number(prs[exKey]) || 0;
  return (
    <div style={S.overlay} onClick={onClose}>
      <div style={S.sheet} onClick={(e) => e.stopPropagation()}>
        <div style={S.sheetHandle} />
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
          <ExoThumb exKey={exKey} photo={exPhotos && exPhotos[exKey]} size={52} editable onPhoto={onSetPhoto} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 900, fontSize: 19, lineHeight: 1.15 }}>{ex.name}</div>
            <div style={{ fontSize: 12, opacity: 0.6, marginTop: 2 }}><LoadTag ex={ex} />{muscleLabel(ex.primary)}{ex.perHand ? " · charge par main" : ""}</div>
            <VariantPicker ex={ex} />
          </div>
          <button style={S.closeBtn} onClick={onClose} aria-label="Fermer">✕</button>
        </div>

        <ExoRankBar exKey={exKey} />
        {ex.custom && <CustomExoActions ex={ex} flash={flash} />}

        {stagnation[exKey] && (() => { const sg = stagnation[exKey]; return (
          <div style={{ ...S.stagBox, marginTop: 10 }}>📉 <b>Pas de record depuis {sg.weeks} semaines.</b> {sg.variants.length ? <>Essaie une variante : <b>{sg.variants.join(" ou ")}</b>. </> : null}{sg.deload ? <>Ou fais une semaine allégée à ~{fmtKg(sg.deload)} kg × 8 (−10 %) pour relancer.</> : null}</div>); })()}

        <div style={{ marginTop: 12 }}>
          {(() => { const g = goals.find((x) => x.exKey === exKey);
            if (goalEdit) return <GoalEditor ex={ex} bw={bw} onCancel={() => setGoalEdit(false)} onSave={(ng) => { onAddGoal(ng); setGoalEdit(false); flash("Objectif fixé 🎯"); }} />;
            if (g) return <GoalCard goal={g} status={goalStatus(g, history, lifts, bw)} onDelete={() => onRemoveGoal(g.id)} />;
            return <button style={{ ...S.btnGhost, width: "100%", borderStyle: "dashed" }} onClick={() => setGoalEdit(true)}>🎯 Fixer un objectif daté</button>; })()}
        </div>

        <div style={S.statGrid}>
          <div style={S.statTile}><div style={S.statVal}>{st?.count || 0}×</div><div style={S.statLbl}>réalisé</div></div>
          {ex.isTime ? <div style={S.statTile}><div style={S.statVal}>{Math.max(st?.maxS || 0, rec?.best1RM || 0) || "—"}{(st?.maxS || rec?.best1RM) ? " s" : ""}</div><div style={S.statLbl}>meilleur temps</div></div> : <>
            <div style={S.statTile}><div style={S.statVal}>{st?.maxW ? fmtLoad(ex, st.maxW) : manualPR ? `${manualPR}kg` : "—"}</div><div style={S.statLbl}>max poids{st?.maxW ? ` · ${st.maxW.reps} reps` : ""}</div></div>
            <div style={S.statTile}><div style={S.statVal}>{st?.maxR ? st.maxR.reps : "—"}</div><div style={S.statLbl}>max reps{st?.maxR ? ` · ${fmtLoad(ex, st.maxR)}` : ""}</div></div>
            <div style={S.statTile}><div style={S.statVal}>{fmt1RM(ex, rec?.best1RM)}</div><div style={S.statLbl}>1RM estimé</div></div>
          </>}
          <div style={S.statTile}><div style={S.statVal}>{perfs[0] ? new Date(perfs[0].date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "—"}</div><div style={S.statLbl}>dernière fois</div></div>
          {manualPR > 0 && <div style={S.statTile}><div style={S.statVal}>{manualPR}kg</div><div style={S.statLbl}>PR déclaré</div></div>}
        </div>

        {top && (
          <div style={{ ...S.bestBox, marginTop: 12 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 11, letterSpacing: 1, textTransform: "uppercase", opacity: 0.7, fontWeight: 700 }}>🏆 Meilleure performance</div>
              <div style={{ fontWeight: 800, fontSize: 15, marginTop: 2 }}>{fmtSet(ex, top.bestSet)}</div>
              <div style={{ fontSize: 11.5, opacity: 0.7 }}>{fmtD(top.date)}{top.gymName ? ` · 📍 ${top.gymName}` : ""}</div>
            </div>
            <button style={S.btnGhost} onClick={() => go(top.id)}>✏️ Modifier</button>
          </div>
        )}

        <div style={{ ...S.miniLabel, margin: "18px 0 8px" }}>{perfs.length > 5 ? `5 dernières performances sur ${perfs.length}` : "Dernières performances"} · touche pour modifier</div>
        {perfs.length === 0 ? <div style={{ fontSize: 13, opacity: 0.55 }}>Aucune séance avec cet exercice pour l'instant.</div> : (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6 }}>
            {perfs.slice(0, shown).map((p) => {
              const open = sel === p.id;
              return (
                <div key={p.id} style={{ ...S.perfRow, ...(open ? S.perfRowOn : {}) }} onClick={() => setSel(open ? null : p.id)}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 13.5 }}>{fmtSet(ex, p.bestSet)}{p.id === top?.id && " 🏆"}{p.flagged && <span style={S.warnTag}>⚠ à vérifier</span>}</div>
                      <div style={{ fontSize: 11.5, opacity: 0.6 }}>{fmtD(p.date)} · {p.sets.length} série{p.sets.length > 1 ? "s" : ""}{p.gymName ? ` · ${p.gymName}` : ""}</div>
                    </div>
                    {!ex.isTime && <span style={{ fontSize: 11.5, opacity: 0.6, flexShrink: 0 }}>1RM {fmt1RM(ex, p.best)}</span>}
                    <span style={{ opacity: 0.35, transform: open ? "rotate(90deg)" : "none", transition: ".2s" }}>›</span>
                  </div>
                  {open && (
                    <div style={{ marginTop: 8 }} onClick={(e) => e.stopPropagation()}>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>{p.sets.map((x, i) => <span key={i} style={S.prChip}>{setLabel(p.sets, i)}. {fmtSet(ex, x)}</span>)}</div>
                      <button style={{ ...S.btnPrimary, width: "100%", marginTop: 10 }} onClick={() => go(p.id)}>✏️ Modifier cette séance</button>
                    </div>
                  )}
                </div>
              );
            })}
            {perfs.length > shown && (
              <button style={{ ...S.btnGhost, width: "100%", marginTop: 2 }} onClick={() => setShown((n) => n + 5)}>
                Voir plus ({Math.min(5, perfs.length - shown)} de plus · {perfs.length - shown} restantes)
              </button>
            )}
            {shown > 5 && perfs.length > 5 && <button style={{ ...S.linkBtn, width: "100%" }} onClick={() => setShown(5)}>Réduire</button>}
          </div>
        )}

        <div style={{ marginTop: 18 }}><div style={S.miniLabel}>Progression du 1RM estimé</div><div style={{ marginTop: 6 }}><ProgressChart points={progressionFor(exKey)} unit={ex.isTime ? "s" : "kg"} onGoToSession={go} /></div></div>
        {!ex.isTime && <div style={{ marginTop: 14 }}><div style={S.miniLabel}>Charge max par séance (kg)</div><div style={{ marginTop: 6 }}><ProgressChart points={weightHistoryFor(exKey)} unit="kg" onGoToSession={go} /></div></div>}

        <div style={{ marginTop: 16 }}>
          <button style={{ ...S.btnGhost, width: "100%" }} onClick={() => setManual((v) => !v)}>{manual ? "Fermer la saisie manuelle" : "＋ Saisir une perf ou un PR à la main"}</button>
          {manual && <div style={{ marginTop: 10 }}>
            <ExoForm ex={ex} bw={bw} onSave={(e, w, r) => { setBestLift(exKey, e, w, r); flash("Performance enregistrée ✓"); }} />
            <PRInput ex={ex} value={prs[exKey]} onSave={(v) => { setPR(exKey, v); flash("PR enregistré ✓"); }} />
          </div>}
        </div>

        <div style={{ marginTop: 16 }}><div style={S.miniLabel}>Muscles ciblés</div>
          {zoneOf(exKey) && <div style={{ ...S.zoneTag, marginTop: 6, fontSize: 12.5 }}>🎯 {zoneOf(exKey)}</div>}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
            {Object.entries(ex.muscles).sort((a, b) => b[1] - a[1]).map(([mk, w]) => <span key={mk} style={{ ...S.chip, opacity: 0.4 + w * 0.6 }}>{muscleLabel(mk)} {Math.round(w * 100)}%</span>)}
          </div></div>
        {ex.tips && <div style={{ marginTop: 14 }}><div style={S.miniLabel}>Conseils de forme</div><ul style={S.tipList}>{ex.tips.map((t, i) => <li key={i} style={S.tipItem}>{t}</li>)}</ul></div>}
        {ex.yt && <a href={ex.yt} target="_blank" rel="noopener noreferrer" style={{ ...S.btnGhost, display: "block", textAlign: "center", textDecoration: "none", marginTop: 12, color: "#ff5c8a" }}>▶ Voir la technique sur YouTube</a>}
      </div>
    </div>
  );
}

/* Fiche d'un exo perso : état de la proposition, modifier, proposer, archiver. */
function CustomExoActions({ ex, flash }) {
  const ctx = useContext(ExoCtx);
  const [busy, setBusy] = useState(false);
  const rec = (ctx?.customEx || []).find((c) => c.key === ex.key);
  if (!rec) return null;
  const st = rec.suggestion?.status;
  const meta = SUGGESTION_STATUS[st];
  const canPropose = !st || st === "mail";
  const propose = async () => {
    setBusy(true);
    const res = await sendExerciseSuggestion(rec, ex);
    setBusy(false);
    if (res.ok) { ctx.saveCustomEx?.({ ...rec, suggestion: { status: "pending", at: Date.now() } }); flash && flash("Proposé à l'admin ✓"); }
    else window.location.href = suggestionMailto(rec, ex, { pseudo: "", muscleLabel, loadLabel: LOAD_TYPES[ex.loadType]?.label || "Autre" });
  };
  return (
    <div style={{ marginTop: 10 }}>
      {meta && (
        <div style={{ fontSize: 12.5, fontWeight: 700, color: meta.color }}>
          {meta.icon} {meta.label}{rec.suggestion?.note ? <span style={{ fontWeight: 500, opacity: 0.85 }}> — « {rec.suggestion.note} »</span> : null}
        </div>
      )}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
        <button type="button" style={S.btnGhost} onClick={() => ctx.editCustomEx(ex.key)}>✏️ Modifier</button>
        {canPropose && <button type="button" style={S.btnGhost} disabled={busy} onClick={propose}>{busy ? "Envoi…" : "🏅 Proposer pour le classement"}</button>}
        {ex.archived ? <button type="button" style={S.btnGhost} onClick={() => { ctx.archiveCustomEx(ex.key, false); flash && flash("Exercice restauré ✓"); }}>Restaurer</button> :
        <button type="button" style={{ ...S.btnGhost, color: "#ff6b6b" }}
          onClick={() => { if (confirm(`Archiver « ${ex.name} » ? Il ne sera plus proposé, mais ton historique est gardé.`)) { ctx.archiveCustomEx(ex.key); flash && flash("Exercice archivé"); } }}>Archiver</button>}
      </div>
    </div>
  );
}
