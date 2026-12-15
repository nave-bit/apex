// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import React, { useState, useMemo } from "react";
import { Seg } from "../components/Nav.jsx";
import { StreakBadges } from "../components/StreakBadges.jsx";
import { Avatar } from "../components/ui.jsx";
import { EX_BY_KEY, MUSCLES } from "../data/exercises.jsx";
import { RankScale, fmt1RM, rankProgress } from "../lib/helpers.jsx";
import { safeDataImg } from "../lib/security.js";
import { fmtDur, fmtKg, goalStatus, periodReport } from "../lib/training.jsx";
import { RankBadge, UnrankedBadge } from "../ranks/RankBadge.jsx";
import { SuggestionTab } from "./Exercises.jsx";
import { History } from "./History.jsx";
import { Nutrition } from "./Nutrition.jsx";
import { RanksTab } from "./Ranks.jsx";
import { Settings } from "./Settings.jsx";
import { Calendar, Measures, StatsTab } from "./Stats.jsx";
import { S } from "../styles.js";
import { ProfilePic, readAvatarSquare } from "../theme/themes.jsx";

/* ------------------------------ ACCUEIL ------------------------------ */
export function Home({ profile, overall, muscleScores, levelInfo, totalXp, xpNow, history, prs, lifts, bw, loggedCount, routines, onStart, goTo, anomalies, onGoToSession, goals = [], onOpenExo }) {
  const rk = rankProgress(overall);
  const lastByRoutine = {}; history.forEach((s) => { if (s.routineId && !lastByRoutine[s.routineId]) lastByRoutine[s.routineId] = s.date; });
  const quick = [...routines].sort((a, b) => +new Date(lastByRoutine[b.id] || 0) - +new Date(lastByRoutine[a.id] || 0)).slice(0, 3);
  const alertIds = Object.keys(anomalies || {});
  const last = history[0];
  const weekCount = history.filter((s) => (Date.now() - +new Date(s.date)) / 864e5 <= 7).length;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
      {/* carte héros (compacte) */}
      <section style={{ ...S.card, ...S.heroCard, padding: 16 }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <div style={{ flex: 1, minWidth: 0, display: "grid", gap: 10 }}>
            <div style={{ fontWeight: 900, fontSize: 20, lineHeight: 1.1 }}>Salut {profile.pseudo || "athlète"} 👋</div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <RankBadge score={overall} size={44} locked={!(overall > 0)} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 800, color: overall > 0 ? rk.tier.glow : "var(--muted-2,#8a92a0)", fontSize: 14 }}>{overall > 0 ? rk.label : "Non classé — enregistre une perf pour être placé"}</div>
                <div style={S.track}><div style={{ ...S.trackFill, width: `${overall > 0 ? Math.round(rk.pct * 100) : 0}%`, background: `linear-gradient(90deg, ${rk.tier.color}, ${rk.tier.glow})` }} /></div>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ ...S.levelChip }}>NIV <b style={{ fontSize: 16, color: "#ffb55c" }}>{levelInfo.level}</b></div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 10.5, opacity: 0.6, fontVariantNumeric: "tabular-nums" }}>{Math.round(levelInfo.into)} / {levelInfo.need} XP</div>
                <div style={{ ...S.track, marginTop: 3 }}><div style={{ ...S.trackFill, width: `${Math.round(levelInfo.pct * 100)}%`, background: "linear-gradient(90deg,#ffb55caa,#ffb55c)" }} /></div>
              </div>
            </div>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginTop: 14 }}>
          <div style={S.statTile}><div style={S.statVal}>{weekCount}</div><div style={S.statLbl}>séances / 7 j</div></div>
          <div style={S.statTile}><div style={S.statVal}>{history.length}</div><div style={S.statLbl}>séances au total</div></div>
          <div style={S.statTile}><div style={S.statVal}>{loggedCount}</div><div style={S.statLbl}>exos classés</div></div>
        </div>
      </section>

      {/* à vérifier */}
      {alertIds.length > 0 && (
        <section style={{ ...S.card, ...S.alertCard }}>
          <div style={{ fontWeight: 800, fontSize: 15 }}>⚠️ {alertIds.length} séance{alertIds.length > 1 ? "s" : ""} à vérifier</div>
          <div style={{ fontSize: 12.5, opacity: 0.75, marginTop: 2 }}>Durée ou performance inhabituelle : peut-être une erreur de saisie.</div>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6, marginTop: 10 }}>
            {alertIds.slice(0, 3).map((id) => { const s = history.find((h) => h.id === id); if (!s) return null;
              return (
                <button key={id} onClick={() => onGoToSession(id)} style={S.alertRow}>
                  <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                    <b>{s.name || "Séance"}</b> · {new Date(s.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}
                    <div style={{ fontSize: 11.5, opacity: 0.75, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{anomalies[id][0].msg}</div>
                  </span>
                  <span style={{ fontWeight: 800, flexShrink: 0 }}>Vérifier ›</span>
                </button>); })}
            {alertIds.length > 3 && <button style={{ ...S.btnGhost, fontSize: 12.5 }} onClick={() => goTo("journal", "historique")}>Voir les {alertIds.length} séances</button>}
          </div>
        </section>
      )}

      {/* démarrage rapide */}
      <section style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <div style={S.cardTitle}>Démarrer une séance</div>
          <button style={S.linkBtn} onClick={() => goTo("seances", "base")}>Toutes ›</button>
        </div>
        {quick.length === 0 ? (
          <button style={{ ...S.btnPrimary, width: "100%", padding: 13 }} onClick={() => goTo("seances", "base")}>Créer ou choisir une séance</button>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8 }}>
            {quick.map((r) => (
              <div key={r.id} style={{ ...S.exoInner, display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{r.name || "Séance"}</div>
                  <div style={{ fontSize: 11.5, opacity: 0.55 }}>{(r.exercises || []).length} exos{lastByRoutine[r.id] ? ` · dernière : ${new Date(lastByRoutine[r.id]).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}` : ""}</div>
                </div>
                <button style={S.btnPrimary} onClick={() => onStart(r)}>▶ Go</button>
              </div>
            ))}
          </div>
        )}
      </section>


      <section style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <div style={S.cardTitle}>🎯 Mes objectifs</div>
          <button style={S.linkBtn} onClick={() => goTo("exos", "catalogue")}>＋ Ajouter</button>
        </div>
        {goals.length === 0 ? <div style={{ fontSize: 13, opacity: 0.6 }}>Ouvre un exercice et fixe-toi un objectif daté (ex. 100 kg au développé couché avant juin).</div> : (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8 }}>
            {goals.map((g) => <GoalCard key={g.id} goal={g} status={goalStatus(g, history, lifts, bw)} compact onOpen={() => onOpenExo(g.exKey)} />)}
          </div>
        )}
      </section>

      {last && (
        <section style={S.card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={S.cardTitle}>Dernière séance</div>
            <button style={S.linkBtn} onClick={() => goTo("journal", "historique")}>Journal ›</button>
          </div>
          <div style={{ fontSize: 13, opacity: 0.7, marginTop: 4 }}>{last.name || "Séance"} · {new Date(last.date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}{last.gymName ? ` · 📍 ${last.gymName}` : ""}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
            {(last.exercises || []).map((se) => <span key={se.key} style={S.prChip}>{EX_BY_KEY[se.key]?.name || se.key}</span>)}
          </div>
        </section>
      )}

      <section style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={S.cardTitle}>Rangs par muscle</div>
          <button style={S.linkBtn} onClick={() => goTo("profil", "rangs")}>Détails ›</button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 10 }}>
          {[...MUSCLES].sort((a, b) => muscleScores[b.key] - muscleScores[a.key]).map((m) => {
            const s = muscleScores[m.key]; const p = rankProgress(s);
            return (
              <div key={m.key} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {s > 0 ? <RankBadge score={s} size={26} muscleKey={m.key} /> : <UnrankedBadge size={26} />}
                <span style={{ fontSize: 12.5, flex: 1 }}>{m.label}</span>
                <span style={{ fontSize: 11, fontWeight: 700, color: s > 0 ? p.tier.glow : "var(--muted-2,#8a92a0)" }}>{s > 0 ? `${p.tier.label[0]}${p.sub}` : "NC"}</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* ------------------------------ OBJECTIFS ---------------------------- */
const fmtDate = (t) => new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
export function GoalCard({ goal, status, onOpen, onDelete, compact }) {
  if (!status) return null;
  const { ex, done, pct, eta, deadline, onTrack, points, readyToTry, hitDate } = status;
  const color = done ? "#16a34a" : onTrack === false ? "#d97706" : "var(--accent,#e0245e)";
  const target = ex.isTime ? `${goal.weight} s` : `${ex.bw ? (Number(goal.weight) ? `PDC + ${fmtKg(goal.weight)} kg` : "PDC") : `${fmtKg(goal.weight)} kg`} × ${goal.reps || 1}`;
  return (
    <div style={{ ...S.exoInner, cursor: onOpen ? "pointer" : "default" }} onClick={onOpen}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0, fontWeight: 800, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{compact ? `${ex.name} · ` : "🎯 "}{target}</div>
        <span style={{ fontWeight: 800, color, fontSize: 13 }}>{done ? "Atteint ✓" : `${Math.round(pct * 100)} %`}</span>
      </div>
      <div style={S.track}><div style={{ ...S.trackFill, width: `${Math.round(pct * 100)}%`, background: color }} /></div>
      <div style={{ fontSize: 12, opacity: 0.75, marginTop: 5, lineHeight: 1.4 }}>
        {done ? <>Bravo, objectif atteint{hitDate ? ` le ${fmtDate(hitDate)}` : ""} ! Fixe-toi le suivant.</> :
          readyToTry ? <><b>Ton 1RM estimé dépasse déjà la cible</b> : tente-le à ta prochaine séance !</> :
          eta ? <>À ton rythme : <b>vers le {fmtDate(eta)}</b>{deadline ? (onTrack ? <span style={{ color: "#16a34a", fontWeight: 700 }}> · dans les temps ✓</span> : <span style={{ color: "#d97706", fontWeight: 700 }}> · après ton échéance ({fmtDate(deadline)})</span>) : null}</>
          : points < 3 ? "Encore quelques séances pour estimer une date." : "Pas de progression ces 90 derniers jours : impossible d'estimer une date."}
      </div>
      {onDelete && <button style={{ ...S.linkBtn, paddingLeft: 0, marginTop: 4, fontSize: 12, color: "var(--muted-2,#8a92a0)" }} onClick={(e) => { e.stopPropagation(); if (confirm("Supprimer cet objectif ?")) onDelete(); }}>Supprimer l'objectif</button>}
    </div>
  );
}
export function GoalEditor({ ex, bw, onSave, onCancel }) {
  const [w, setW] = useState(""); const [r, setR] = useState(ex.isTime ? "" : "1");
  const d0 = new Date(Date.now() + 90 * 864e5); const p = (n) => String(n).padStart(2, "0");
  const [date, setDate] = useState(`${d0.getFullYear()}-${p(d0.getMonth() + 1)}-${p(d0.getDate())}`);
  const ok = ex.isTime ? Number(w) > 0 : (Number(w) > 0 || (ex.bw && Number(r) > 0)) && Number(r) > 0;
  return (
    <div style={{ ...S.exoInner, display: "grid", gap: 8 }}>
      <div style={{ display: "flex", gap: 8 }}>
        <label style={{ flex: 1, minWidth: 0 }}><span style={S.obLabel}>{ex.isTime ? "Secondes" : ex.bw ? "Lest (kg, 0 = PDC)" : ex.perHand ? "kg / main" : "Charge (kg)"}</span>
          <input inputMode="decimal" value={w} onChange={(e) => /^\d*[.,]?\d*$/.test(e.target.value) && setW(e.target.value.replace(",", "."))} style={S.input} placeholder={ex.isTime ? "120" : "100"} /></label>
        {!ex.isTime && <label style={{ width: 90 }}><span style={S.obLabel}>Reps</span>
          <input inputMode="numeric" value={r} onChange={(e) => /^\d*$/.test(e.target.value) && setR(e.target.value)} style={S.input} /></label>}
      </div>
      <label><span style={S.obLabel}>Avant le</span><input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={S.input} /></label>
      <div style={{ display: "flex", gap: 8 }}>
        <button style={{ ...S.btnPrimary, flex: 1, opacity: ok ? 1 : 0.45 }} disabled={!ok} onClick={() => onSave({ exKey: ex.key, weight: Number(w) || 0, reps: ex.isTime ? 1 : Number(r) || 1, deadline: date })}>Fixer l'objectif</button>
        <button style={S.btnGhost} onClick={onCancel}>Annuler</button>
      </div>
    </div>
  );
}

/* ------------------------------- BILAN ------------------------------- */
function Report({ history, bw, stagnation, onOpenExo, onGoToSession }) {
  const [days, setDays] = useState(7);
  const rep = useMemo(() => periodReport(history, bw, days), [history, bw, days]);
  const { cur, prev } = rep;
  const delta = (a, b, unit = "") => { if (!b) return null; const d = a - b; if (!d) return <span style={{ opacity: 0.5 }}> =</span>; return <span style={{ color: d > 0 ? "#16a34a" : "#dc2626", fontWeight: 700 }}> {d > 0 ? "▲" : "▼"}{Math.abs(Math.round(d)).toLocaleString("fr-FR")}{unit}</span>; };
  const muscles = MUSCLES.map((m) => ({ ...m, v: cur.perMuscle[m.key] || 0, p: prev.perMuscle[m.key] || 0 })).sort((a, b) => b.v - a.v);
  const maxV = Math.max(1, ...muscles.map((m) => m.v));
  const stag = Object.entries(stagnation);
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
      <Seg items={[[7, "7 derniers jours"], [30, "30 derniers jours"]]} value={days} onChange={setDays} />
      <section style={S.card}>
        <div style={S.statGrid}>
          <div style={S.statTile}><div style={S.statVal}>{cur.sessions}</div><div style={S.statLbl}>séances{delta(cur.sessions, prev.sessions)}</div></div>
          <div style={S.statTile}><div style={S.statVal}>{fmtDur(cur.dur)}</div><div style={S.statLbl}>au total</div></div>
          <div style={S.statTile}><div style={S.statVal}>{cur.sets}</div><div style={S.statLbl}>séries{delta(cur.sets, prev.sets)}</div></div>
        </div>
        <div style={{ fontSize: 12.5, opacity: 0.7, marginTop: 10, textAlign: "center" }}>Volume soulevé : <b>{cur.vol.toLocaleString("fr-FR")} kg</b>{delta(cur.vol, prev.vol, " kg")} <span style={{ opacity: 0.7 }}>vs période précédente</span></div>
      </section>

      <section style={S.card}>
        <div style={S.cardTitle}>🏆 Records battus ({rep.records.length})</div>
        {rep.records.length === 0 ? <div style={{ fontSize: 13, opacity: 0.6, marginTop: 4 }}>Aucun record sur la période. La régularité finit toujours par payer 💪</div> : (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6, marginTop: 8 }}>
            {rep.records.slice(-8).reverse().map((rc, i) => { const ex = EX_BY_KEY[rc.exKey]; return (
              <button key={i} style={S.bestRow} onClick={() => onOpenExo(rc.exKey)}>
                <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>{ex.name}</div>
                  <div style={{ fontSize: 11.5, opacity: 0.6 }}>{new Date(rc.date).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}</div>
                </div>
                <span style={{ fontSize: 12.5, fontWeight: 800, color: "#16a34a" }}>{fmt1RM(ex, rc.v)} <span style={{ opacity: 0.7 }}>(+{Math.round(rc.v - rc.prev)})</span></span>
              </button>); })}
          </div>
        )}
      </section>

      <section style={S.card}>
        <div style={S.cardTitle}>Séries par muscle</div>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 7, marginTop: 10 }}>
          {muscles.map((m) => (
            <div key={m.key} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5 }}>
              <span style={{ width: 86, flexShrink: 0 }}>{m.label}</span>
              <div style={{ ...S.track, flex: 1, marginTop: 0 }}><div style={{ ...S.trackFill, width: `${(m.v / maxV) * 100}%`, background: "var(--accent,#e0245e)" }} /></div>
              <span style={{ width: 52, textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 700 }}>{m.v ? Math.round(m.v * 10) / 10 : "—"}</span>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 11, opacity: 0.5, marginTop: 8 }}>Séries pondérées par la part du muscle dans chaque exo.</div>
      </section>

      {rep.neglected.length > 0 && (
        <section style={{ ...S.card, ...S.alertCard }}>
          <div style={S.cardTitle}>😴 Muscles négligés</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
            {rep.neglected.map((m) => <span key={m.key} style={S.prChip}><b>{m.label}</b>&nbsp;{m.days != null ? `· ${m.days} j` : "· jamais travaillé"}</span>)}
          </div>
          <div style={{ fontSize: 12, opacity: 0.7, marginTop: 8 }}>Pas travaillés depuis plus de 10 jours.</div>
        </section>
      )}

      <section style={S.card}>
        <div style={S.cardTitle}>📉 Stagnation ({stag.length})</div>
        {stag.length === 0 ? <div style={{ fontSize: 13, opacity: 0.6, marginTop: 4 }}>Aucun exo bloqué : tout progresse 👌</div> : (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8, marginTop: 8 }}>
            {stag.map(([key, st]) => { const ex = EX_BY_KEY[key]; return (
              <button key={key} style={{ ...S.bestRow, alignItems: "flex-start" }} onClick={() => onOpenExo(key)}>
                <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>{ex.name} <span style={{ fontWeight: 600, color: "#d97706" }}>· {st.weeks} sem. sans record</span></div>
                  <div style={{ fontSize: 12, opacity: 0.75, marginTop: 2, lineHeight: 1.4 }}>
                    {st.variants.length ? <>Variante : <b>{st.variants.join(" ou ")}</b>. </> : null}{st.deload ? <>Ou semaine allégée : ~{fmtKg(st.deload)} kg × 8 (−10 %).</> : null}
                  </div>
                </div>
                <span style={{ opacity: 0.35 }}>›</span>
              </button>); })}
          </div>
        )}
      </section>
    </div>
  );
}

/* ------------------------------ JOURNAL ------------------------------ */
export function Journal({ sub, setSub, history, cardio, bw, profile, lifts, prs, gyms, dataTabProps, focusSessionId, onFocusHandled, flash, anomalies, onGoToSession, stagnation, onOpenExo }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
      <Seg items={[["historique", "Historique"], ["bilan", "Bilan"], ["calendrier", "Calendrier"], ["stats", "Stats"]]} value={sub} onChange={setSub} />
      {sub === "bilan" && <Report history={history} bw={bw} stagnation={stagnation || {}} onOpenExo={onOpenExo} onGoToSession={onGoToSession} />}
      {sub === "historique" && <History history={history} bw={bw} profile={profile} routines={[]} lifts={lifts} prs={prs} gyms={gyms} anomalies={anomalies} onAnomalyOk={dataTabProps.onAnomalyOk} onClear={dataTabProps.onClearHistory} onDeleteSession={dataTabProps.onDeleteSession} onUpdateSession={dataTabProps.onUpdateSession} focusSessionId={focusSessionId} onFocusHandled={onFocusHandled} flash={flash} />}
      {sub === "calendrier" && <Calendar history={history} cardio={cardio} onGoToSession={onGoToSession} />}
      {sub === "stats" && <StatsTab history={history} cardio={cardio} bw={bw} />}
    </div>
  );
}

/* ------------------------------ PROFIL ------------------------------- */
export function ProfilHub({ sub, setSub, profile, setProfile, muscleScores, bw, overall, levelInfo, history, prs, lifts, dataTabProps, onResetOnboarding, account, setAccount, flash, foodLog, setFoodLog, myFoods, setMyFoods }) {
  const rk = rankProgress(overall);
  const picRef = React.useRef(null);
  const [picBusy, setPicBusy] = useState(false);
  const pickPic = async (e) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    setPicBusy(true);
    try {
      const dataUrl = await readAvatarSquare(file);
      if (!safeDataImg(dataUrl)) flash && flash("Format d'image non pris en charge");
      else { setProfile((pr) => ({ ...pr, avatar: dataUrl })); flash && flash("Photo de profil mise à jour ✓"); }
    } catch { flash && flash("Impossible de charger cette image"); }
    setPicBusy(false);
  };
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
      <section style={{ ...S.card, display: "flex", alignItems: "center", gap: 12, padding: 14 }}>
        <input ref={picRef} type="file" accept="image/*" onChange={pickPic} style={{ display: "none" }} />
        <div style={{ position: "relative", flexShrink: 0 }}>
          <ProfilePic profile={profile} size={64} ring={overall > 0 ? rk.tier.glow : undefined}
                      title={profile.avatar ? "Changer la photo" : "Ajouter une photo"} onClick={() => !picBusy && picRef.current?.click()} />
          <div style={{ position: "absolute", right: -2, bottom: -2, width: 22, height: 22, borderRadius: "50%", background: "#e0245e",
                        display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: "#fff",
                        border: "2px solid var(--card,#151a22)", pointerEvents: "none" }}>{picBusy ? "…" : "✎"}</div>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 17 }}>{profile.pseudo || "Athlète"}</div>
          <div style={{ fontSize: 12, opacity: 0.6 }}>{rk.label} · Niveau {levelInfo.level}{profile.height ? ` · ${profile.height} cm` : ""}{bw ? ` · ${bw} kg` : ""}</div>
          {profile.avatar && (
            <button type="button" onClick={() => setProfile((pr) => ({ ...pr, avatar: null }))}
                    style={{ background: "none", border: "none", padding: 0, marginTop: 4, color: "#ff6b6b", fontSize: 11.5, fontWeight: 600, cursor: "pointer" }}>
              Retirer la photo
            </button>
          )}
        </div>
        <RankBadge score={overall} size={48} />
      </section>
      <Seg items={[["rangs", "Rangs"], ["badges", "Badges"], ["mesures", "Mesures"], ["nutrition", "Nutrition"], ["parametres", "Réglages"], ["suggestion", "💡 Suggestion"]]} value={sub} onChange={setSub} />
      {sub === "suggestion" && <SuggestionTab profile={profile} account={account} flash={flash} />}
      {sub === "rangs" && <>
        <section style={{ ...S.card, display: "flex", justifyContent: "center" }}><Avatar muscleScores={muscleScores} size={170} /></section>
        <RanksTab muscleScores={muscleScores} bw={bw} />
        <RankScale bw={bw} />
      </>}
      {sub === "badges" && <StreakBadges history={history} levelInfo={levelInfo} prs={prs} lifts={lifts} bw={bw} />}
      {sub === "mesures" && <Measures profile={profile} setProfile={setProfile} flash={flash} />}
      {sub === "nutrition" && <Nutrition profile={profile} setProfile={setProfile} foodLog={foodLog} setFoodLog={setFoodLog} myFoods={myFoods} setMyFoods={setMyFoods} />}
      {sub === "parametres" && <Settings profile={profile} setProfile={setProfile} dataTabProps={dataTabProps} onResetOnboarding={onResetOnboarding} account={account} setAccount={setAccount} />}
    </div>
  );
}
