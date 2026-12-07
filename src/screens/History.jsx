// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { useState, useEffect } from "react";
import { MuscleIcon } from "../components/ui.jsx";
import { EX_BY_KEY } from "../data/exercises.jsx";
import { fmt1RM, isPD, setPerf, setValid } from "../lib/helpers.jsx";
import { durationSuggestion, fixSuggestion, fmtDur } from "../lib/training.jsx";
import { S } from "../styles.js";
import { SET_TYPES, cleanSetType, isWarmup, nextSetType, setLabel, setTypeAria, withSetType } from "../lib/setTypes.js";

/* --------------------------- HISTORIQUE ------------------------------- */
/* date ISO <-> valeur d'un <input type="datetime-local"> (heure locale) */
const toLocalInput = (iso) => { const d = new Date(iso || Date.now()); const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const fromLocalInput = (v) => { const d = new Date(v); return isNaN(+d) ? null : d.toISOString(); };
export function History({ history, bw, profile, routines, lifts, prs, gyms = [], anomalies = {}, onAnomalyOk, onClear, onDeleteSession, onUpdateSession, focusSessionId, onFocusHandled, flash }) {
  // volume : pour les séries PD, la charge = poids du corps + lest
  const volumeOf = (s) => { let v = 0; s.exercises.forEach((ex) => { const meta = EX_BY_KEY[ex.key]; ex.sets.forEach((st) => { if (isWarmup(st)) return; const load = isPD(meta, st) ? (Number(bw) || 0) + (Number(st.weight) || 0) : (Number(st.weight) || 0); v += load * (Number(st.reps) || 0); }); }); return Math.round(v); };
  const prevSameName = (s, idx) => history.slice(idx + 1).find((h) => h.name === s.name && h.routineId === s.routineId);
  const [openId, setOpenId] = useState(null);
  const [editing, setEditing] = useState(null); // session en cours d'édition (copie)

  const startEdit = (s) => { const c = JSON.parse(JSON.stringify(s)); c._dt = toLocalInput(c.date); c._dur = c.durationSec >= 60 ? String(Math.round(c.durationSec / 60)) : ""; setEditing(c); };

  // Arrivée depuis un graphe : ouvrir + éditer directement la séance ciblée
  useEffect(() => {
    if (!focusSessionId) return;
    const s = history.find((h) => h.id === focusSessionId);
    if (s) { setOpenId(focusSessionId); startEdit(s); setTimeout(() => { try { document.getElementById(`ses-${focusSessionId}`)?.scrollIntoView({ block: "center" }); } catch {} }, 50); }
    onFocusHandled?.();
  }, [focusSessionId]);

  const editSet = (ei, si, field, val) => {
    const v = val.replace(",", "."); if (v !== "" && !/^\d*\.?\d*$/.test(v)) return;
    setEditing((p) => ({ ...p, exercises: p.exercises.map((ex, i) => i !== ei ? ex : { ...ex, sets: ex.sets.map((st, j) => j !== si ? st : { ...st, [field]: v }) }) }));
  };
  const cycleTypeEdit = (ei, si) => setEditing((p) => ({ ...p, exercises: p.exercises.map((ex, i) => i !== ei ? ex : { ...ex, sets: ex.sets.map((st, j) => j !== si ? st : withSetType(st, nextSetType(st.type))) }) }));
  const delSet = (ei, si) => setEditing((p) => ({ ...p, exercises: p.exercises.map((ex, i) => i !== ei ? ex : { ...ex, sets: ex.sets.filter((_, j) => j !== si) }) }));
  const addSetEdit = (ei) => setEditing((p) => ({ ...p, exercises: p.exercises.map((ex, i) => { if (i !== ei) return ex; const last = ex.sets[ex.sets.length - 1] || {}; return { ...ex, sets: [...ex.sets, EX_BY_KEY[ex.key]?.isTime ? { secs: "" } : { weight: last.weight || "", reps: last.reps || "", ...(last.pd ? { pd: true } : {}) }] }; }) }));
  const togglePDEdit = (ei) => setEditing((p) => ({ ...p, exercises: p.exercises.map((ex, i) => { if (i !== ei) return ex; const on = !ex.sets.every((st) => st.pd); return { ...ex, sets: ex.sets.map((st) => ({ ...st, pd: on })) }; }) }));
  const saveEdit = () => {
    const date = fromLocalInput(editing._dt) || editing.date;
    const g = gyms.find((x) => x.id === editing.gymId);
    const dur = Number(editing._dur);
    onUpdateSession(editing.id, { name: editing.name, date, exercises: editing.exercises.map((ex) => ({ ...ex, sets: ex.sets.filter((st) => st.secs || st.reps || st.weight) })),
      gymId: editing.gymId || null, gymName: g ? g.name : (editing.gymId ? editing.gymName : ""),
      durationSec: dur > 0 ? dur * 60 : editing.durationSec, anomalyOk: false });
    setEditing(null); flash("Séance modifiée ✓");
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
      {history.length === 0 ? (
        <div style={{ ...S.card, textAlign: "center", padding: 28, opacity: 0.6 }}>Aucune séance terminée. Démarre une séance depuis l'onglet « Séances », ou importe ton historique Hevy depuis « Données ».</div>
      ) : (
        <>
          <div style={{ fontSize: 12, opacity: 0.5 }}>{history.length} séances enregistrées</div>
          {history.map((s, idx) => {
            const vol = volumeOf(s); const prev = prevSameName(s, idx); const prevVol = prev ? volumeOf(prev) : null;
            const diff = prevVol != null ? vol - prevVol : null;
            const isOpen = openId === s.id;
            const issues = anomalies[s.id];
            return (
              <div key={s.id} id={`ses-${s.id}`} style={{ ...S.card, ...(issues ? { borderColor: "#f59e0b" } : {}) }}>
                {issues && (
                  <div style={S.anomBox}>
                    <div style={{ fontWeight: 800, fontSize: 12.5 }}>⚠️ Valeur{issues.length > 1 ? "s" : ""} inhabituelle{issues.length > 1 ? "s" : ""} — erreur de saisie ?</div>
                    {issues.map((it, k) => <div key={k} style={{ fontSize: 12, marginTop: 3, opacity: 0.9 }}>• {it.msg}</div>)}
                    <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                      <button style={{ ...S.btnPrimary, padding: "7px 12px", fontSize: 12.5 }} onClick={() => startEdit(s)}>✏️ Corriger</button>
                      <button style={{ ...S.btnGhost, padding: "7px 12px", fontSize: 12.5 }} onClick={() => { onAnomalyOk && onAnomalyOk(s.id); flash("Séance confirmée ✓"); }}>C'est correct</button>
                    </div>
                  </div>
                )}
                <div onClick={() => setOpenId(isOpen ? null : s.id)} style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", cursor: "pointer" }}>
                  <div><div style={{ fontWeight: 800, fontSize: 16 }}>{s.name || "Séance"}</div>
                    <div style={{ fontSize: 12, opacity: 0.55 }}>{new Date(s.date).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}{" · "}{new Date(s.date).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}{s.durationSec ? ` · ${fmtDur(s.durationSec)}` : ""}{s.source === "hevy" ? " · Hevy" : ""}</div>
                    {s.gymName && <div style={{ fontSize: 11.5, opacity: 0.65, marginTop: 2 }}>📍 {s.gymName}</div>}</div>
                  <div style={{ textAlign: "right" }}><div style={{ fontSize: 11, opacity: 0.4 }}>Volume</div>
                    <div style={{ fontWeight: 800, color: "#ff5c8a" }}>{vol} kg</div>
                    {diff != null && <div style={{ fontSize: 11, fontWeight: 700, color: diff >= 0 ? "#4ade80" : "#ff6b6b" }}>{diff >= 0 ? "▲" : "▼"} {Math.abs(diff)} kg</div>}</div>
                </div>

                {!isOpen && (
                  <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 4, marginTop: 10 }}>
                    {s.exercises.map((ex) => { const meta = EX_BY_KEY[ex.key]; const done = ex.sets.filter((st) => setValid(meta, st)).length;
                      return <div key={ex.key} style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}><span style={{ opacity: 0.85 }}>{meta?.name || ex.key}</span><span style={{ opacity: 0.5 }}>{done} séries</span></div>; })}
                  </div>
                )}

                {isOpen && (
                  <div style={{ marginTop: 12, borderTop: "1px solid #232833", paddingTop: 12 }}>
                    {s.exercises.map((ex) => { const meta = EX_BY_KEY[ex.key];
                      return (
                        <div key={ex.key} style={{ marginBottom: 12 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}><MuscleIcon muscles={meta?.muscles || {}} size={28} /><span style={{ fontWeight: 700, fontSize: 13.5 }}>{meta?.name || ex.key}</span>{ex.ss && <span style={{ ...S.ssLabel, marginBottom: 0 }}>🔗 superset</span>}</div>
                          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 3 }}>
                            {ex.sets.map((st, i) => (
                              <div key={i} style={{ display: "flex", gap: 10, fontSize: 13, opacity: 0.8, paddingLeft: 36 }}>
                                <span style={{ width: 16, opacity: SET_TYPES[cleanSetType(st.type)] ? 1 : 0.5, color: SET_TYPES[cleanSetType(st.type)]?.color, fontWeight: SET_TYPES[cleanSetType(st.type)] ? 800 : undefined }}
                                  title={SET_TYPES[cleanSetType(st.type)]?.label}>{setLabel(ex.sets, i)}</span>
                                {meta?.isTime ? <span>{st.secs}s</span> : <span>{isPD(meta, st) ? (Number(st.weight) ? `PD + ${st.weight} kg` : "PD") : `${st.weight || "—"} kg`} × {st.reps || "—"}{setValid(meta, st) ? ` · 1RM ${fmt1RM(meta, setPerf(meta, st, bw))}` : ""}</span>}
                              </div>
                            ))}
                          </div>
                          {ex.note && <div style={{ fontSize: 12.5, opacity: 0.75, fontStyle: "italic", paddingLeft: 36, marginTop: 4, color: "#8fe0b0" }}>📝 {ex.note}</div>}
                        </div>
                      ); })}
                    <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                      <button style={{ ...S.btnGhost, flex: 1 }} onClick={() => startEdit(s)}>✏️ Modifier</button>
                      <button style={{ ...S.btnGhost, color: "#ff6b6b" }} onClick={() => { if (confirm("Supprimer cette séance ?")) onDeleteSession(s.id); }}>🗑 Supprimer</button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          <button style={{ ...S.btnGhost, color: "#ff6b6b" }} onClick={() => { if (confirm("Effacer TOUT l'historique ?")) onClear(); }}>Effacer tout l'historique</button>
        </>
      )}

      {/* Overlay d'édition */}
      {editing && (
        <div style={S.overlay}>
          <div style={S.sheet}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div style={{ fontWeight: 800, fontSize: 18 }}>Modifier la séance</div>
              <button style={S.btnGhost} onClick={() => setEditing(null)}>Annuler</button>
            </div>
            {anomalies[editing.id] && (
              <div style={{ ...S.anomBox, marginBottom: 10 }}>
                <div style={{ fontWeight: 800, fontSize: 12.5 }}>⚠️ À vérifier</div>
                {anomalies[editing.id].map((it, k) => <div key={k} style={{ fontSize: 12, marginTop: 3 }}>• {it.msg}</div>)}
              </div>
            )}
            <input value={editing.name || ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Nom de la séance" style={{ ...S.input, marginBottom: 10 }} />
            <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              <label style={{ flex: 2, minWidth: 0 }}><span style={S.obLabel}>Date & heure</span>
                <input type="datetime-local" value={editing._dt || ""} onChange={(e) => setEditing({ ...editing, _dt: e.target.value })} style={{ ...S.input, minWidth: 0 }} /></label>
              <label style={{ flex: 1, minWidth: 0 }}><span style={S.obLabel}>Durée (min)</span>
                <input inputMode="numeric" value={editing._dur || ""} onChange={(e) => /^\d*$/.test(e.target.value) && setEditing({ ...editing, _dur: e.target.value })} placeholder="—" style={S.input} /></label>
            </div>
            {(anomalies[editing.id] || []).some((a) => a.type === "duration") && (() => { const d = durationSuggestion(history, editing); return (
              <div style={{ ...S.suggNote, display: "flex", alignItems: "center", gap: 8, marginTop: -2, marginBottom: 10 }}>
                <span style={{ flex: 1 }}>💡 Durée proposée : <b>{d.mins} min</b> <span style={{ opacity: 0.7 }}>({d.label})</span></span>
                <button style={{ ...S.btnPrimary, padding: "7px 12px", fontSize: 12.5 }} onClick={() => setEditing({ ...editing, _dur: String(d.mins) })}>Appliquer</button>
              </div>); })()}
            <label style={{ display: "block", marginBottom: 12 }}><span style={S.obLabel}>Salle</span>
              <select value={editing.gymId || ""} onChange={(e) => setEditing({ ...editing, gymId: e.target.value || null })} style={S.input}>
                <option value="">— Non renseignée —</option>
                {editing.gymId && !gyms.some((g) => g.id === editing.gymId) && <option value={editing.gymId}>{editing.gymName || "Salle"}</option>}
                {gyms.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select></label>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
              {editing.exercises.map((ex, ei) => { const meta = EX_BY_KEY[ex.key];
                return (
                  <div key={ei} style={S.card}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}><MuscleIcon muscles={meta?.muscles || {}} size={28} /><span style={{ fontWeight: 700, flex: 1 }}>{meta?.name || ex.key}</span>
                      {meta && !meta.isTime && (meta.bw ? <span style={{ ...S.pdBtn, ...S.pdBtnOn, cursor: "default" }}>PD</span>
                        : <button style={{ ...S.pdBtn, ...(ex.sets.length && ex.sets.every((st) => st.pd) ? S.pdBtnOn : {}) }} onClick={() => togglePDEdit(ei)}>PD</button>)}</div>
                    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6 }}>
                      {ex.sets.map((st, si) => { const issue = (anomalies[editing.id] || []).find((a) => a.exKey === ex.key && a.setIdx === si); const sg = issue ? fixSuggestion(history, editing, ex.key, si) : null; return (
                        <div key={si} style={issue ? S.badRow : undefined}>
                          <div style={{ ...S.setGrid, gridTemplateColumns: "34px minmax(0,1fr) minmax(0,1fr) 36px" }}>
                            <button type="button" aria-label={setTypeAria(st)} title="Normale → Échauffement → Dégressive" onClick={() => cycleTypeEdit(ei, si)}
                              style={{ ...S.setTypeBtn, ...(SET_TYPES[cleanSetType(st.type)] ? { color: SET_TYPES[cleanSetType(st.type)].color, borderColor: `${SET_TYPES[cleanSetType(st.type)].color}66`, background: `${SET_TYPES[cleanSetType(st.type)].color}1f` } : {}) }}>
                              <b style={{ fontSize: 14, opacity: issue || st.type ? 1 : 0.55, color: issue ? "#d97706" : undefined }}>{issue ? "⚠" : setLabel(ex.sets, si)}</b>
                              {!meta?.isTime && isPD(meta, st) && <span style={{ ...S.pdTag, marginRight: 0, marginTop: 2, fontSize: 8.5, padding: "0 4px" }}>PD</span>}
                            </button>
                            {meta?.isTime ? (
                              <input inputMode="decimal" placeholder="s" value={st.secs || ""} onChange={(e) => editSet(ei, si, "secs", e.target.value)} style={{ ...S.logInput, gridColumn: "2 / 4" }} />
                            ) : (
                              <>
                                <input inputMode="decimal" placeholder={isPD(meta, st) ? "lest" : "kg"} value={st.weight || ""} onChange={(e) => editSet(ei, si, "weight", e.target.value)} style={S.logInput} />
                                <input inputMode="numeric" placeholder="reps" value={st.reps || ""} onChange={(e) => editSet(ei, si, "reps", e.target.value)} style={S.logInput} />
                              </>
                            )}
                            <button aria-label="Supprimer la série" style={{ ...S.delSetBtn, color: "#ef4444" }} onClick={() => delSet(ei, si)}>×</button>
                          </div>
                          {sg && (
                            <div style={{ ...S.suggNote, display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
                              <span style={{ flex: 1, minWidth: 0 }}>💡 {(sg.typoW || sg.typoR) ? "Faute de frappe ? " : ""}Proposé : <b>{meta?.isTime ? `${sg.secs} s` : issue.field === "reps" ? `${sg.reps} reps` : `${sg.weight} kg`}</b> <span style={{ opacity: 0.7 }}>({sg.label})</span></span>
                              <button style={{ ...S.btnPrimary, padding: "7px 12px", fontSize: 12.5 }} onClick={() => { if (meta?.isTime) editSet(ei, si, "secs", String(sg.secs)); else if (issue.field === "reps") editSet(ei, si, "reps", String(sg.reps)); else editSet(ei, si, "weight", String(sg.weight)); }}>Appliquer</button>
                            </div>
                          )}
                        </div>
                      ); })}
                    </div>
                    <button style={{ ...S.btnGhost, fontSize: 12, marginTop: 8 }} onClick={() => addSetEdit(ei)}>+ série</button>
                  </div>
                ); })}
            </div>
            <button style={{ ...S.btnPrimary, width: "100%", padding: 14, marginTop: 16 }} onClick={saveEdit}>Enregistrer les modifications</button>
          </div>
        </div>
      )}
    </div>
  );
}
