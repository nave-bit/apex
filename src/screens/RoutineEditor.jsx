// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import React, { useContext, useState, useEffect, useMemo, useRef } from "react";
import { YtEmbed } from "../components/YtEmbed.jsx";
import { ExoThumb, MuscleIcon } from "../components/ui.jsx";
import { CustomTag, ExoCtx, ExoPR, ExoRankBar } from "../components/widgets.jsx";
import { EXERCISES, EX_BY_KEY, MUSCLES, VariantPicker, exVariantOf, muscleLabel, parseYtId, yt, ytEmbed, ytWatch, zoneOf } from "../data/exercises.jsx";
import { fmtTime, isPD, setValid, suggestNext, uid } from "../lib/helpers.jsx";
import { safeYtId } from "../lib/security.js";
import { PLATE_STYLE, askNotifPermission, cancelRestNotif, fmtKg, isBarbell, loadIncrement, platesFor, progressionPlan, roundLoad, scheduleRestNotif } from "../lib/training.jsx";
import { S } from "../styles.js";
import { SET_TYPES, cleanSetType, isDrop, isWarmup, nextSetType, setLabel, setTypeAria, withSetType } from "../lib/setTypes.js";

/* ------------------------- ROUTINE EDITOR ----------------------------- */
export function RoutineEditor({ routine, onSave, onCancel, exPhotos, onSetPhoto }) {
  const [name, setName] = useState(routine.name || "");
  const [exercises, setExercises] = useState(routine.exercises || []);
  const [picker, setPicker] = useState(false);
  const [pSearch, setPSearch] = useState("");
  const [pMuscle, setPMuscle] = useState(null);
  const exoCtx = useContext(ExoCtx);
  // Crée un exo perso puis l'ajoute directement à la séance.
  const createEx = () => exoCtx?.openExEditor?.({ name: pSearch.trim(), muscle: pMuscle || "" }, (key) => { setExercises((prev) => (prev.some((e) => e.key === key) ? prev : [...prev, { key, sets: 3, targetReps: 8, rest: 90 }])); setPicker(false); setPSearch(""); });
  const toggle = (key) => setExercises((prev) => prev.some((e) => e.key === key) ? prev.filter((e) => e.key !== key) : [...prev, { key, sets: 3, targetReps: 8, rest: 90 }]);
  const isSel = (key) => exercises.some((e) => e.key === key);
  const pq = pSearch.trim().toLowerCase();
  const pickerResults = (pq || pMuscle) ? EXERCISES.filter((e) => (!pMuscle || e.primary === pMuscle) && (!pq || e.name.toLowerCase().includes(pq))).slice(0, 60) : null;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
      <section style={S.card}><div style={S.miniLabel}>Nom de la séance</div>
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="ex. Push lundi…" style={{ ...S.input, marginTop: 8 }} /></section>
      <section style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={S.cardTitle}>Exercices ({exercises.length})</div>
          <button style={S.btnGhost} onClick={() => setPicker(!picker)}>{picker ? "Fermer" : "+ Ajouter"}</button>
        </div>
        {exercises.length === 0 && !picker && <div style={{ opacity: 0.5, fontSize: 13.5, marginTop: 8 }}>Touche « + Ajouter ».</div>}
        {!picker && exercises.map((e) => { const ex = EX_BY_KEY[e.key];
          return (
            <div key={e.key} style={{ ...S.exoInner, marginTop: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}><ExoThumb exKey={e.key} photo={exPhotos && exPhotos[e.key]} size={36} editable onPhoto={onSetPhoto} />
                <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{ex.name}</div><ExoPR exKey={e.key} badge={26} /></div>
                <button style={{ ...S.btnGhost, color: "#ff6b6b", padding: "4px 10px" }} onClick={() => toggle(e.key)} aria-label="Retirer cet exercice">×</button></div>
              <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
                <MiniNum label="Séries" value={e.sets} onChange={(v) => setExercises((p) => p.map((x) => x.key === e.key ? { ...x, sets: v } : x))} />
                {!ex.isTime && <MiniNum label="Reps" value={e.targetReps} onChange={(v) => setExercises((p) => p.map((x) => x.key === e.key ? { ...x, targetReps: v } : x))} />}
                <MiniNum label="Repos (s)" value={e.rest || 90} step={15} onChange={(v) => setExercises((p) => p.map((x) => x.key === e.key ? { ...x, rest: v } : x))} />
              </div>
            </div>
          ); })}
        {picker && (
          <div style={{ marginTop: 10 }}>
            <input value={pSearch} onChange={(e) => setPSearch(e.target.value)} placeholder="🔍 Rechercher un exercice…" style={S.input} />
            {exoCtx?.openExEditor && <button type="button" onClick={createEx} style={{ ...S.btnGhost, width: "100%", marginTop: 8, borderStyle: "dashed", fontWeight: 700 }}>＋ Créer un exercice{pSearch.trim() ? ` « ${pSearch.trim()} »` : ""}</button>}
            <div className="apx-chips" style={S.chipScroll}>
              {MUSCLES.map((m) => <button key={m.key} onClick={() => setPMuscle(pMuscle === m.key ? null : m.key)} style={{ ...S.chipBtn, ...(pMuscle === m.key ? S.chipBtnOn : {}) }}>{m.label}</button>)}
            </div>
            <div style={{ marginTop: 10, display: "grid", gap: 12 }}>
              {pickerResults ? (
                <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6 }}>
                  {pickerResults.length === 0 ? <div style={{ opacity: 0.5, fontSize: 13, textAlign: "center", padding: 16 }}>Aucun exercice trouvé.</div> :
                   pickerResults.map((ex) => (
                    <div key={ex.key} onClick={() => toggle(ex.key)} style={{ ...S.pickRow, ...(isSel(ex.key) ? S.pickRowOn : {}) }}>
                      <MuscleIcon muscles={ex.muscles} size={32} />
                      <span style={{ flex: 1, fontWeight: 600, fontSize: 13.5 }}>{ex.name}</span>
                      {ex.custom && <CustomTag ex={ex} compact />}
                      <span style={{ fontSize: 18, color: isSel(ex.key) ? "var(--accent,#e0245e)" : "var(--muted-2,#3a3f4a)", fontWeight: 800 }}>{isSel(ex.key) ? "✓" : "+"}</span>
                    </div>
                  ))}
                </div>
              ) : MUSCLES.map((m) => { const list = EXERCISES.filter((e) => e.primary === m.key).slice(0, 10); if (!list.length) return null;
                return (
                  <div key={m.key}><div style={{ ...S.miniLabel, marginBottom: 6 }}>{m.label} <span style={{ opacity: 0.5, fontWeight: 400 }}>(cherche pour voir tout)</span></div>
                    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6 }}>
                      {list.map((ex) => (
                        <div key={ex.key} onClick={() => toggle(ex.key)} style={{ ...S.pickRow, ...(isSel(ex.key) ? S.pickRowOn : {}) }}>
                          <MuscleIcon muscles={ex.muscles} size={32} />
                          <span style={{ flex: 1, fontWeight: 600, fontSize: 13.5 }}>{ex.name}</span>
                          <span style={{ fontSize: 18, color: isSel(ex.key) ? "var(--accent,#e0245e)" : "var(--muted-2,#3a3f4a)", fontWeight: 800 }}>{isSel(ex.key) ? "✓" : "+"}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ); })}
            </div>
          </div>
        )}
      </section>
      <div style={{ display: "flex", gap: 10 }}>
        <button style={{ ...S.btnPrimary, flex: 1, padding: 14, opacity: exercises.length ? 1 : 0.4 }} disabled={!exercises.length} onClick={() => onSave({ id: routine.id, name, exercises })}>Enregistrer</button>
        <button style={S.btnGhost} onClick={onCancel}>Annuler</button>
      </div>
    </div>
  );
}
function MiniNum({ label, value, onChange, step = 1 }) {
  return (
    <div style={{ flex: 1 }}><div style={{ fontSize: 10.5, opacity: 0.5, marginBottom: 3 }}>{label}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <button style={S.stepBtn} onClick={() => onChange(Math.max(step, value - step))} aria-label="Diminuer">−</button>
        <span style={{ minWidth: 28, textAlign: "center", fontWeight: 700 }}>{value}</span>
        <button style={S.stepBtn} onClick={() => onChange(value + step)} aria-label="Augmenter">+</button>
      </div>
    </div>
  );
}

/* Panneau vidéo d'un exercice :
   - si une vidéo a été enregistrée pour cet exo → lecteur intégré (embed direct, fiable) ;
   - sinon → bouton de recherche YouTube + champ pour coller le lien d'une vidéo,
     qui sera mémorisée pour toutes les prochaines séances. */
function ExoVideoPanel({ exKey, name, vidId, onSetVid, ytUrl }) {
  vidId = safeYtId(vidId);
  const [linkInput, setLinkInput] = useState("");
  const [err, setErr] = useState("");
  const save = () => {
    const id = parseYtId(linkInput);
    if (!id) { setErr("Lien non reconnu — colle une URL YouTube (watch, youtu.be, shorts…)"); return; }
    onSetVid && onSetVid(exKey, id); setLinkInput(""); setErr("");
  };
  return (
    <div style={{ marginBottom: 10 }}>
      {vidId ? (
        <>
          <YtEmbed id={vidId} title={`Vidéo ${name}`} allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" />
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <a href={ytWatch(vidId)} target="_blank" rel="noopener noreferrer" style={S.ytLink}>Ouvrir dans YouTube ↗</a>
            <button style={{ ...S.ytLink, background: "none", border: "none", cursor: "pointer", padding: 0, opacity: 0.7 }} onClick={() => onSetVid && onSetVid(exKey, null)}>changer de vidéo</button>
          </div>
        </>
      ) : (
        <div style={{ ...S.exoInner, padding: 12 }}>
          <a href={ytUrl} target="_blank" rel="noopener noreferrer" style={{ ...S.btnGhost, display: "block", textAlign: "center", textDecoration: "none", color: "#ff6b6b", fontWeight: 700 }}>
            ▶ Chercher « {name} » sur YouTube ↗
          </a>
          <div style={{ fontSize: 11.5, opacity: 0.6, margin: "10px 0 6px" }}>Tu as trouvé LA bonne vidéo ? Colle son lien : elle sera intégrée ici à chaque séance.</div>
          <div style={{ display: "flex", gap: 6 }}>
            <input value={linkInput} onChange={(e) => { setLinkInput(e.target.value); setErr(""); }} placeholder="https://youtube.com/watch?v=…" style={{ ...S.input, fontSize: 13 }} />
            <button style={{ ...S.btnPrimary, padding: "8px 14px" }} onClick={save}>OK</button>
          </div>
          {err && <div style={{ fontSize: 11.5, color: "#ff6b6b", marginTop: 5 }}>{err}</div>}
        </div>
      )}
    </div>
  );
}

export function SessionLogger({ session, onChange, lastSessionSets, prs, muscleScores, stagnation = {}, gyms = [], onAddGym, exPhotos, onSetPhoto, exVids, onSetVid, onFinish, onCancel, onMinimize }) {
  const routine = session.routine;
  const [addOpen, setAddOpen] = useState(false);       // picker "+ Ajouter un exercice"
  const [addSearch, setAddSearch] = useState("");
  const [addMuscle, setAddMuscle] = useState(null);
  const exoCtx = useContext(ExoCtx);
  const [showRoutineVid, setShowRoutineVid] = useState(false); // vidéo de la séance (routine importée de YouTube)
  const [elapsed, setElapsed] = useState(0);            // chrono séance
  // Repos basé sur une heure de fin : reste juste même si l'écran se verrouille.
  const [restEnd, setRestEnd] = useState(() => (session.restEnd && session.restEnd > Date.now() ? session.restEnd : 0));
  const [restTotal, setRestTotal] = useState(session.restTotal || 0);
  const [now, setNow] = useState(Date.now());
  const rest = restEnd ? Math.max(0, Math.ceil((restEnd - now) / 1000)) : 0;
  const startRef = useRef(session.startedAt || Date.now());
  // Séries pré-remplies avec la dernière séance + progression automatique.
  const buildExo = (key, nSets, targetReps, restSec, extra = {}) => {
    const ex = EX_BY_KEY[key];
    const plan = progressionPlan(ex, lastSessionSets(key), targetReps, nSets);
    const empty = Array.from({ length: nSets }, () => (ex.isTime ? { secs: "", done: false } : { weight: "", reps: targetReps ? String(targetReps) : "", done: false }));
    return { key, rest: restSec || 90, note: "", targetReps: Number(targetReps) || 0, sets: plan ? plan.sets : empty, planMsg: plan?.msg || null, bumped: !!plan?.bumped, ...extra };
  };
  const [data, setData] = useState(() =>
    session.data || routine.exercises.map((e) => buildExo(e.key, e.sets || 3, e.targetReps, e.rest, e.ss ? { ss: e.ss } : {}))
  );
  const [focus, setFocus] = useState(null); // { ei, si } série active (barre −/+ et disques)
  const [barW, setBarW] = useState(() => { try { return Number(localStorage.getItem("apex_bar")) || 20; } catch { return 20; } });
  const [openYt, setOpenYt] = useState({});   // { [exKey]: bool } lecteur vidéo ouvert
  const [openInfo, setOpenInfo] = useState({}); // { [exKey]: bool } détails rang/objectif
  const [noteOpen, setNoteOpen] = useState({});
  const [menuFor, setMenuFor] = useState(null); // index de l'exo dont le menu ⋯ est ouvert
  const [pinned, setPinned] = useState(session.pinned || {});   // { [exKey]: bool } priorité manuelle (override)
  const [gym, setGym] = useState(session.gym || null);          // salle de la séance
  const [gymEdit, setGymEdit] = useState(false);
  // Astuce « touche le numéro pour changer le type de série », masquée dès la 1re utilisation.
  const [typeHint, setTypeHint] = useState(() => { try { return !localStorage.getItem("apex_settype_hint"); } catch { return true; } });

  // Sauvegarde continue de la séance en cours (survit à la fermeture de la page).
  useEffect(() => { onChange && onChange({ data, startedAt: startRef.current, pinned, gym, restEnd, restTotal }); }, [data, pinned, gym, restEnd]);

  // --- Priorité automatique : muscles en retard (sous la moyenne) = à travailler en priorité ---
  const laggingMuscles = useMemo(() => {
    if (!muscleScores) return new Set();
    const vals = MUSCLES.map((m) => muscleScores[m.key] || 0).filter((v) => v > 0);
    if (!vals.length) return new Set();
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    return new Set(MUSCLES.filter((m) => (muscleScores[m.key] || 0) < avg - 2).map((m) => m.key));
  }, [muscleScores]);
  const isPriority = (exKey) => {
    if (exKey in pinned) return pinned[exKey];
    return laggingMuscles.has(EX_BY_KEY[exKey]?.primary);
  };
  const togglePin = (exKey) => setPinned((p) => ({ ...p, [exKey]: !isPriority(exKey) }));

  // chrono séance
  useEffect(() => {
    const tick = () => { setNow(Date.now()); setElapsed(Math.floor((Date.now() - startRef.current) / 1000)); };
    const id = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick); // recalcule dès qu'on revient sur l'appli
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, []);
  const startRest = (sec, label) => { const end = Date.now() + sec * 1000; setRestEnd(end); setRestTotal(sec); setNow(Date.now()); askNotifPermission(); scheduleRestNotif(end, label ? `Prochaine série : ${label}` : undefined); };
  const addRest = (sec) => setRestEnd((e) => { const end = (e || Date.now()) + sec * 1000; scheduleRestNotif(end); return end; });
  const skipRest = () => { setRestEnd(0); cancelRestNotif(); };
  // signal de fin de repos (vibration + bip)
  const prevRest = useRef(0);
  useEffect(() => {
    if (prevRest.current > 0 && rest === 0) {
      try { if (navigator.vibrate) navigator.vibrate([120, 60, 120]); } catch {}
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) {
          const ac = new Ctx(); const o = ac.createOscillator(); const g = ac.createGain();
          o.connect(g); g.connect(ac.destination); o.frequency.value = 880; o.type = "sine";
          g.gain.setValueAtTime(0.001, ac.currentTime);
          g.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + 0.02);
          g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.35);
          o.start(); o.stop(ac.currentTime + 0.36);
          setTimeout(() => { try { ac.close(); } catch {} }, 600);
        }
      } catch {}
    }
    prevRest.current = rest;
  }, [rest]);

  const update = (ei, si, field, val) => {
    const v = val.replace(",", ".");
    if (v !== "" && !/^\d*\.?\d*$/.test(v)) return;
    setData((prev) => prev.map((ex, i) => i !== ei ? ex : { ...ex, sets: ex.sets.map((s, j) => j !== si ? s : { ...s, [field]: v, pre: false }) }));
  };
  // Boutons −/+ (charge par cran adapté, reps ±1)
  const nudge = (ei, si, field, delta) => setData((prev) => prev.map((ex, i) => i !== ei ? ex : { ...ex, sets: ex.sets.map((s, j) => {
    if (j !== si) return s;
    const v = Math.max(0, roundLoad((Number(s[field]) || 0) + delta));
    return { ...s, [field]: v ? String(v) : (field === "weight" ? "" : "0"), pre: false };
  }) }));
  // Supersets : groupes d'exos enchaînés sans repos entre eux
  const ssMembers = (tag) => data.map((e, i) => (e.ss && e.ss === tag ? i : -1)).filter((i) => i >= 0);
  const ssLabels = (() => { const m = {}; let n = 0; data.forEach((e) => { if (e.ss && !(e.ss in m)) m[e.ss] = String.fromCharCode(65 + n++); }); return m; })();
  const linkNext = (ei) => setData((prev) => { if (ei >= prev.length - 1) return prev; const tag = prev[ei].ss || prev[ei + 1].ss || uid(); return prev.map((e, i) => (i === ei || i === ei + 1) ? { ...e, ss: tag } : e); });
  const unlink = (ei) => setData((prev) => { const tag = prev[ei].ss; let next = prev.map((e, i) => i === ei ? { ...e, ss: undefined } : e); const left = next.filter((e) => e.ss === tag); if (left.length < 2) next = next.map((e) => e.ss === tag ? { ...e, ss: undefined } : e); return next; });
  // Type de série : normale → échauffement (É) → dégressive (D) → normale.
  const cycleType = (ei, si) => {
    setData((prev) => prev.map((ex, i) => i !== ei ? ex : { ...ex, sets: ex.sets.map((s, j) => j !== si ? s : { ...withSetType(s, nextSetType(s.type)), pre: false }) }));
    if (typeHint) { setTypeHint(false); try { localStorage.setItem("apex_settype_hint", "1"); } catch {} }
  };
  const validateSet = (ei, si) => {
    const wasDone = data[ei].sets[si]?.done;
    setData((prev) => prev.map((ex, i) => i !== ei ? ex : { ...ex, sets: ex.sets.map((s, j) => j !== si ? s : { ...s, done: !s.done, pre: false }) }));
    if (wasDone) return; // on dé-valide : pas de repos
    // Série dégressive juste après : on l'enchaîne sans repos.
    if (isDrop(data[ei].sets[si + 1])) { setFocus({ ei, si: si + 1 }); return; }
    const tag = data[ei].ss;
    if (tag) {
      const mem = ssMembers(tag); const pos = mem.indexOf(ei);
      if (pos < mem.length - 1) { // pas le dernier du superset → on enchaîne directement
        const nxt = mem[pos + 1]; setFocus({ ei: nxt, si: Math.min(si, data[nxt].sets.length - 1) });
        setTimeout(() => { try { document.getElementById(`logex-${nxt}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); } catch {} }, 60);
        return;
      }
      const r = Math.max(...mem.map((i) => data[i].rest || 90)); startRest(r, EX_BY_KEY[data[mem[0]].key]?.name); return;
    }
    const base = data[ei].rest || 90;
    startRest(isWarmup(data[ei].sets[si]) ? Math.min(base, 60) : base, EX_BY_KEY[data[ei].key]?.name); // échauffement : 60 s max
  };
  const addSet = (ei) => setData((prev) => prev.map((ex, i) => i !== ei ? ex : { ...ex, sets: [...ex.sets, EX_BY_KEY[ex.key].isTime ? { secs: "", done: false } : { weight: ex.sets[ex.sets.length - 1]?.weight || "", reps: ex.sets[ex.sets.length - 1]?.reps || "", done: false, ...(ex.sets[ex.sets.length - 1]?.pd ? { pd: true } : {}) }] }));
  // Signale l'exo « au poids du corps » (PD) : le poids saisi devient un lest optionnel.
  const togglePD = (ei) => setData((prev) => prev.map((ex, i) => {
    if (i !== ei) return ex;
    const on = !ex.sets.every((st) => st.pd);
    return { ...ex, sets: ex.sets.map((st) => ({ ...st, pd: on })) };
  }));
  const removeSet = (ei, si) => setData((prev) => prev.map((ex, i) => i !== ei ? ex : { ...ex, sets: ex.sets.length > 1 ? ex.sets.filter((_, j) => j !== si) : ex.sets }));
  const setNote = (ei, val) => setData((prev) => prev.map((ex, i) => i !== ei ? ex : { ...ex, note: val }));
  const move = (ei, dir) => setData((prev) => {
    const j = ei + dir;
    if (j < 0 || j >= prev.length) return prev;
    const next = [...prev]; [next[ei], next[j]] = [next[j], next[ei]]; return next;
  });
  // Ajoute un exercice EN COURS de séance (n'importe lequel de la base).
  const addExercise = (key) => {
    const ex = EX_BY_KEY[key]; if (!ex) return;
    setData((prev) => prev.some((e) => e.key === key) ? prev : [...prev, buildExo(key, 3, 0, 90, { added: true })]);
    setAddOpen(false); setAddSearch(""); setAddMuscle(null);
  };
  const removeExercise = (ei) => {
    const meta = EX_BY_KEY[data[ei]?.key];
    if (confirm(`Retirer « ${meta?.name || "cet exercice"} » de la séance ?`)) setData((prev) => prev.filter((_, i) => i !== ei));
  };

  return (
    <div style={S.overlay}>
      <div style={S.sheet}>
        {/* barre collante : réduire · chrono · repos */}
        <div style={S.logTop}>
          <button style={S.iconBtn} onClick={onMinimize} aria-label="Réduire la séance">⌄</button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 10, opacity: 0.55, textTransform: "uppercase", letterSpacing: 1, fontWeight: 700 }}>Séance</div>
            <div style={{ fontSize: 22, fontWeight: 900, fontVariantNumeric: "tabular-nums", lineHeight: 1.1 }}>{fmtTime(elapsed)}</div>
          </div>
          {rest > 0 ? (
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 10, opacity: 0.55, textTransform: "uppercase", letterSpacing: 1, fontWeight: 700 }}>Repos</div>
                <div style={{ fontSize: 22, fontWeight: 900, color: "#0ea5e9", fontVariantNumeric: "tabular-nums", lineHeight: 1.1 }}>{fmtTime(rest)}</div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 4 }}>
                <button style={S.restMini} onClick={() => addRest(15)} aria-label="Ajouter 15 secondes de repos">+15</button>
                <button style={S.restMini} onClick={skipRest}>Passer</button>
              </div>
            </div>
          ) : <span style={{ fontSize: 11, opacity: 0.45, textAlign: "right", maxWidth: 110, lineHeight: 1.3 }}>Gardée même si tu fermes l'app</span>}
          {rest > 0 && <div style={{ position: "absolute", left: 0, bottom: 0, height: 3, width: `${(rest / (restTotal || 1)) * 100}%`, background: "#0ea5e9", transition: "width 1s linear", borderRadius: 99 }} />}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <div style={{ fontSize: 20, fontWeight: 800, flex: 1 }}>{routine.name || "Séance"}</div>
          {safeYtId(routine.ytId) && (
            <button style={{ ...S.ytBtn, ...(showRoutineVid ? S.ytBtnOn : {}) }} onClick={() => setShowRoutineVid((v) => !v)}>▶ Vidéo de la séance</button>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
          <span style={S.gymChip}>📍 {gym?.name || "Salle non renseignée"}</span>
          <button style={{ ...S.restMini, padding: "4px 10px" }} onClick={() => setGymEdit((v) => !v)}>{gymEdit ? "fermer" : "changer"}</button>
        </div>
        {gymEdit && (
          <div style={{ ...S.card, padding: 12, marginBottom: 12, display: "grid", gap: 6 }}>
            {gyms.map((g) => (
              <div key={g.id} onClick={() => { setGym({ id: g.id, name: g.name }); setGymEdit(false); }} style={{ ...S.pickRow, ...(gym?.id === g.id ? S.pickRowOn : {}) }}>🏟️ <span style={{ flex: 1, fontWeight: 600 }}>{g.name}</span></div>
            ))}
            <input placeholder="＋ Nouvelle salle puis Entrée" style={S.input}
              onKeyDown={(e) => { if (e.key === "Enter" && e.currentTarget.value.trim() && onAddGym) { const g = onAddGym(e.currentTarget.value); setGym({ id: g.id, name: g.name }); setGymEdit(false); } }} />
          </div>
        )}
        {safeYtId(routine.ytId) && showRoutineVid && (
          <div style={{ marginBottom: 12 }}>
            <div style={S.ytWrap}>
              <iframe style={S.ytFrame} src={ytEmbed(routine.ytId)} title="Vidéo de la séance"
                frameBorder="0" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
            </div>
            <a href={ytWatch(routine.ytId)} target="_blank" rel="noopener noreferrer" style={S.ytLink}>Ouvrir dans YouTube ↗</a>
          </div>
        )}

        {(() => {
          const pris = data.filter((ex) => isPriority(ex.key));
          return pris.length ? (
            <div style={S.priSummary}>
              🎯 À prioriser aujourd'hui : <b>{pris.map((ex) => EX_BY_KEY[ex.key]?.name).join(", ")}</b>
              <div style={{ fontSize: 11, opacity: 0.7, marginTop: 2 }}>Muscles en retard sur tes rangs — donne-leur le meilleur de ton énergie.</div>
            </div>
          ) : null;
        })()}

        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
          {data.map((ex, ei) => {
            const meta = EX_BY_KEY[ex.key];
            const last = lastSessionSets(ex.key);
            const sugg = !meta.isTime ? suggestNext(meta, last) : null;
            const pr = prs[ex.key];
            const pri = isPriority(ex.key);
            const auto = !(ex.key in pinned) && pri;
            const infoOpen = !!openInfo[ex.key];
            const doneCount = ex.sets.filter((s) => s.done).length;
            const pdAll = !meta.isTime && (meta.bw || ex.sets.every((st) => st.pd));
            const ssTag = ex.ss && ssMembers(ex.ss).length > 1 ? ex.ss : null;
            const ssPos = ssTag ? ssMembers(ssTag).indexOf(ei) : -1;
            const stag = stagnation[ex.key];
            return (
              <div key={ex.key} id={`logex-${ei}`} style={{ ...S.logCard, ...(pri ? S.cardPriority : {}), ...(ssTag ? S.ssCard : {}), scrollMarginTop: 90 }}>
                {ssTag && <div style={S.ssLabel}>🔗 Superset {ssLabels[ssTag]} · {ssPos + 1}/{ssMembers(ssTag).length}{ssPos < ssMembers(ssTag).length - 1 ? " — enchaîne sans repos" : " — repos après cet exo"}</div>}
                {pri && (
                  <div style={S.priBanner}>
                    <span>🎯 Priorité{auto ? ` · ${muscleLabel(meta.primary)} en retard` : ""}</span>
                    <button style={S.priPin} onClick={() => togglePin(ex.key)}>{ex.key in pinned ? "retirer" : "épingler"}</button>
                  </div>
                )}
                {/* en-tête compact : photo · nom · progression · menu */}
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <ExoThumb exKey={ex.key} photo={exPhotos && exPhotos[ex.key]} size={42} editable onPhoto={onSetPhoto} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: 15.5, lineHeight: 1.2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{meta.name}</div>
                    <VariantPicker ex={meta} compact />
                    <div style={{ fontSize: 12, opacity: 0.6, marginTop: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {doneCount}/{ex.sets.length} séries{last ? ` · avant : ${last.filter((s) => setValid(meta, s)).slice(0, 3).map((s) => meta.isTime ? `${s.secs}s` : `${isPD(meta, s) ? (Number(s.weight) ? "PD+" + s.weight : "PD") : s.weight}×${s.reps}`).join(", ")}` : ""}
                    </div>
                  </div>
                  <button aria-label="Options" style={S.iconBtn} onClick={() => setMenuFor(menuFor === ei ? null : ei)}>⋯</button>
                </div>

                {/* menu d'options (évite d'entasser les boutons) */}
                {menuFor === ei && (
                  <div style={S.menuRow}>
                    <button style={S.menuBtn} disabled={ei === 0} onClick={() => move(ei, -1)}>▲ Monter</button>
                    <button style={S.menuBtn} disabled={ei === data.length - 1} onClick={() => move(ei, 1)}>▼ Descendre</button>
                    <button style={S.menuBtn} onClick={() => togglePin(ex.key)}>{pri ? "★ Priorité" : "☆ Priorité"}</button>
                    <button style={S.menuBtn} onClick={() => setOpenYt((o) => ({ ...o, [ex.key]: !o[ex.key] }))}>▶ Vidéo</button>
                    {ssTag
                      ? <button style={S.menuBtn} onClick={() => { unlink(ei); setMenuFor(null); }}>⛓ Délier</button>
                      : ei < data.length - 1 && <button style={S.menuBtn} onClick={() => { linkNext(ei); setMenuFor(null); }}>🔗 Superset avec le suivant</button>}
                    <button style={{ ...S.menuBtn, color: "#ef4444" }} onClick={() => { setMenuFor(null); removeExercise(ei); }}>✕ Retirer</button>
                  </div>
                )}
                {openYt[ex.key] && (
                  <div style={{ marginTop: 8 }}><ExoVideoPanel exKey={ex.key} name={meta.name} vidId={exVids && exVids[ex.key]} onSetVid={onSetVid} ytUrl={meta.yt || yt(meta.name)} /></div>
                )}

                {/* rang + objectif : une ligne, détails au toucher */}
                <button style={S.infoToggle} onClick={() => setOpenInfo((o) => ({ ...o, [ex.key]: !o[ex.key] }))}>
                  <ExoPR exKey={ex.key} badge={26} style={{ flex: 1, minWidth: 0 }} />
                  <span style={{ opacity: 0.45, fontSize: 13, flexShrink: 0, transform: infoOpen ? "rotate(90deg)" : "none", transition: ".2s" }}>›</span>
                </button>
                {infoOpen && (
                  <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8, marginTop: 8 }}>
                    <ExoRankBar exKey={ex.key} />
                    {zoneOf(ex.key) && <div style={S.zoneTag}>🎯 {zoneOf(ex.key)}</div>}
                  </div>
                )}
                {ex.planMsg && <div style={{ ...S.suggBox, marginTop: 8, ...(ex.bumped ? S.bumpBox : {}) }}>{ex.planMsg}{ex.sets.some((st) => st.pre) ? " · valeurs pré-remplies en gris, ✓ pour valider" : ""}</div>}
                {!ex.planMsg && sugg && <div style={{ ...S.suggBox, marginTop: 8 }}>💡 {sugg.weight} kg × {sugg.reps} — {sugg.reason.charAt(0).toLowerCase() + sugg.reason.slice(1)}</div>}
                {stag && <div style={{ ...S.stagBox, marginTop: 8 }}>📉 Pas de record depuis {stag.weeks} sem. — essaie {stag.variants.length ? <b>{stag.variants.join(" ou ")}</b> : "une variante"}{stag.deload ? <> ou une semaine allégée (~{fmtKg(stag.deload)} kg × 8)</> : null}.</div>}

                {/* séries : grille fixe qui tient sur 320 px */}
                <div style={{ ...S.setGrid, marginTop: 10, opacity: 0.5, fontSize: 10.5, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase" }}>
                  <span style={{ textAlign: "center" }}>Série</span>
                  {meta.isTime ? <span style={{ gridColumn: "2 / 4", textAlign: "center" }}>Secondes</span> : <>
                    <span style={{ textAlign: "center" }}>{pdAll ? "Lest kg" : meta.perHand ? "kg / main" : "kg"}</span>
                    <span style={{ textAlign: "center" }}>Reps</span></>}
                  <span /><span />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6, marginTop: 4 }}>
                  {ex.sets.map((set, si) => {
                    const isPR = !meta.isTime && !isWarmup(set) && pr && Number(set.weight) > Number(pr) && Number(set.reps) >= 1;
                    const tInfo = SET_TYPES[cleanSetType(set.type)];
                    const inp = { ...S.logInput, ...(set.done ? S.logDone : {}), ...(set.pre ? S.logPre : {}) };
                    const isFocus = focus && focus.ei === ei && focus.si === si;
                    const onF = () => setFocus({ ei, si });
                    const pl = isFocus && isBarbell(meta) && Number(set.weight) > 0 ? platesFor(set.weight, barW) : null;
                    const inc = loadIncrement(meta, Number(set.weight) || 0);
                    return (
                      <React.Fragment key={si}>
                      <div style={S.setGrid} onClick={onF}>
                        <button type="button" aria-label={setTypeAria(set)} title="Normale → Échauffement → Dégressive"
                          onClick={(e) => { e.stopPropagation(); cycleType(ei, si); }}
                          style={{ ...S.setTypeBtn, ...(tInfo ? { color: tInfo.color, borderColor: `${tInfo.color}66`, background: `${tInfo.color}1f` } : {}) }}>
                          <b style={{ fontSize: 14, opacity: set.done || tInfo ? 1 : 0.55 }}>{isPR ? "🏆" : setLabel(ex.sets, si)}</b>
                          {!meta.isTime && isPD(meta, set) && <span style={{ ...S.pdTag, marginRight: 0, marginTop: 2, fontSize: 8.5, padding: "0 4px" }}>PD</span>}
                        </button>
                        {meta.isTime ? (
                          <input type="text" inputMode="decimal" placeholder="s" value={set.secs} onFocus={onF} onChange={(e) => update(ei, si, "secs", e.target.value)} style={{ ...inp, gridColumn: "2 / 4" }} />
                        ) : (
                          <>
                            <input type="text" inputMode="decimal" placeholder={isPD(meta, set) ? "0" : "kg"} value={set.weight} onFocus={onF} onChange={(e) => update(ei, si, "weight", e.target.value)} style={{ ...inp, ...(isPR ? S.logPR : {}) }} />
                            <input type="text" inputMode="numeric" placeholder="reps" value={set.reps} onFocus={onF} onChange={(e) => update(ei, si, "reps", e.target.value)} style={inp} />
                          </>
                        )}
                        <button aria-label="Valider la série" style={{ ...S.checkBtn, ...(set.done ? S.checkOn : {}) }} onClick={(e) => { e.stopPropagation(); validateSet(ei, si); }}>✓</button>
                        <button aria-label="Retirer la série" style={{ ...S.delSetBtn, visibility: ex.sets.length > 1 ? "visible" : "hidden" }} onClick={(e) => { e.stopPropagation(); removeSet(ei, si); }}>×</button>
                      </div>
                      {isFocus && !meta.isTime && (
                        <div style={S.nudgeBar}>
                          <div style={S.nudgeGroup}>
                            <button style={S.nudgeBtn} onClick={() => nudge(ei, si, "weight", -inc)} aria-label={`Retirer ${fmtKg(inc)} kg`}>−{fmtKg(inc)}</button>
                            <span style={S.nudgeLbl}>kg</span>
                            <button style={S.nudgeBtn} onClick={() => nudge(ei, si, "weight", inc)} aria-label={`Ajouter ${fmtKg(inc)} kg`}>+{fmtKg(inc)}</button>
                          </div>
                          <div style={S.nudgeGroup}>
                            <button style={S.nudgeBtn} onClick={() => nudge(ei, si, "reps", -1)} aria-label="Une répétition de moins">−1</button>
                            <span style={S.nudgeLbl}>reps</span>
                            <button style={S.nudgeBtn} onClick={() => nudge(ei, si, "reps", 1)} aria-label="Une répétition de plus">+1</button>
                          </div>
                          {pl && (
                            <div style={S.platesRow}>
                              <span style={{ opacity: 0.7 }}>De chaque côté :</span>
                              {pl.plates.length ? pl.plates.map((p, k) => <span key={k} style={{ ...S.plate, ...(PLATE_STYLE[p] || {}) }}>{fmtKg(p)}</span>) : <span style={{ fontWeight: 700 }}>barre seule</span>}
                              {!pl.ok && <span style={{ color: "#d97706", fontWeight: 700 }}>(+{fmtKg(pl.rest)} impossible)</span>}
                              <button style={S.barToggle} onClick={() => { const n = barW === 20 ? 15 : barW === 15 ? 10 : 20; setBarW(n); try { localStorage.setItem("apex_bar", String(n)); } catch {} }}>barre {barW} kg</button>
                            </div>
                          )}
                        </div>
                      )}
                      </React.Fragment>
                    );
                  })}
                </div>
                {typeHint && ei === 0 && (
                  <div style={S.setTypeHint}>Astuce : touche le numéro d'une série pour la passer en <b style={{ color: SET_TYPES.warmup.color }}>É</b>chauffement ou en <b style={{ color: SET_TYPES.drop.color }}>D</b>égressive. L'échauffement ne compte pas dans tes records.</div>
                )}
                <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                  <button style={{ ...S.btnGhost, flex: 1, padding: "10px 12px" }} onClick={() => addSet(ei)}>＋ Série</button>
                  {!meta.isTime && (meta.bw
                    ? <span style={{ ...S.pdBtn, ...S.pdBtnOn, cursor: "default", padding: "10px 12px" }} title="Exercice au poids du corps">PD</span>
                    : <button title="Signaler : au poids du corps" style={{ ...S.pdBtn, ...(pdAll ? S.pdBtnOn : {}), padding: "10px 12px" }} onClick={() => togglePD(ei)}>{pdAll ? "✓ Poids du corps" : "Poids du corps"}</button>)}
                </div>
                {(ex.note || noteOpen[ex.key]) ? (
                  <textarea value={ex.note} onChange={(e) => setNote(ei, e.target.value)} placeholder="📝 Sensations, réglage machine, douleur…" rows={2} style={S.noteInput} autoFocus={!ex.note} />
                ) : (
                  <button style={{ ...S.linkBtn, marginTop: 6, paddingLeft: 0, fontSize: 12.5 }} onClick={() => setNoteOpen((o) => ({ ...o, [ex.key]: true }))}>📝 Ajouter une note</button>
                )}
              </div>
            );
          })}

        </div>

        {/* ---- Ajouter un exercice PENDANT la séance ---- */}
        <div style={{ marginTop: 14 }}>
          {!addOpen ? (
            <button style={{ ...S.btnGhost, width: "100%", padding: 13, fontSize: 14, fontWeight: 700, borderStyle: "dashed" }} onClick={() => setAddOpen(true)}>＋ Ajouter un exercice à la séance</button>
          ) : (
            <div style={{ ...S.card, padding: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <div style={{ fontWeight: 800 }}>Ajouter un exercice</div>
                <button style={{ ...S.btnGhost, padding: "4px 10px", fontSize: 12 }} onClick={() => { setAddOpen(false); setAddSearch(""); setAddMuscle(null); }}>Fermer</button>
              </div>
              <input value={addSearch} onChange={(e) => setAddSearch(e.target.value)} placeholder="🔍 Rechercher un exercice…" style={S.input} autoFocus />
              {exoCtx?.openExEditor && <button type="button" style={{ ...S.btnGhost, width: "100%", marginTop: 8, borderStyle: "dashed", fontWeight: 700 }}
                onClick={() => exoCtx.openExEditor({ name: addSearch.trim(), muscle: addMuscle || "" }, (key) => { if (!data.some((d) => d.key === key)) addExercise(key); setAddOpen(false); setAddSearch(""); setAddMuscle(null); })}>
                ＋ Créer un exercice{addSearch.trim() ? ` « ${addSearch.trim()} »` : ""}
              </button>}
              <div className="apx-chips" style={S.chipScroll}>
                {MUSCLES.map((m) => <button key={m.key} onClick={() => setAddMuscle(addMuscle === m.key ? null : m.key)} style={{ ...S.chipBtn, ...(addMuscle === m.key ? S.chipBtnOn : {}) }}>{m.label}</button>)}
              </div>
              <div style={{ marginTop: 10, display: "grid", gap: 6, maxHeight: 300, overflowY: "auto" }}>
                {(() => {
                  const q = addSearch.trim().toLowerCase();
                  const list = EXERCISES.filter((e) => (!addMuscle || e.primary === addMuscle) && (!q || e.name.toLowerCase().includes(q) || (e.aliases || []).some((a) => a.includes(q)))).slice(0, 40);
                  if (!q && !addMuscle) return <div style={{ opacity: 0.5, fontSize: 13, textAlign: "center", padding: 10 }}>Cherche par nom ou filtre par muscle.</div>;
                  if (!list.length) return <div style={{ opacity: 0.5, fontSize: 13, textAlign: "center", padding: 10 }}>Aucun exercice trouvé.</div>;
                  return list.map((ex2) => {
                    const already = data.some((d) => d.key === ex2.key);
                    return (
                      <div key={ex2.key} onClick={() => !already && addExercise(ex2.key)} style={{ ...S.pickRow, ...(already ? { opacity: 0.4, cursor: "default" } : {}) }}>
                        <MuscleIcon muscles={ex2.muscles} size={32} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: 13.5 }}>{ex2.name}</div>
                          {zoneOf(ex2.key) && <div style={{ fontSize: 10.5, opacity: 0.55, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{zoneOf(ex2.key)}</div>}
                        </div>
                        <ExoPR exKey={ex2.key} badge={26} style={{ flexShrink: 0, maxWidth: "45%" }} />
                        <span style={{ fontSize: 18, color: already ? "var(--muted,#3a3f4a)" : "var(--accent,#e0245e)", fontWeight: 800 }}>{already ? "✓" : "+"}</span>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          )}
        </div>

        <div style={S.logBottom}>
        <button style={{ ...S.btnPrimary, width: "100%", padding: 15, fontSize: 15.5 }}
          onClick={() => onFinish({ routineId: routine.id, name: routine.name, durationSec: elapsed, gymId: gym?.id || null, gymName: gym?.name || "", exercises: data.map((ex) => ({ key: ex.key, note: ex.note || "", rest: ex.rest || 90, ...(ex.ss ? { ss: ex.ss } : {}),
            ...(EX_BY_KEY[ex.key]?.variants ? { variant: exVariantOf(EX_BY_KEY[ex.key]) } : {}),
            // les séries pré-remplies jamais touchées ni validées ne sont pas enregistrées
            sets: ex.sets.filter((st) => !st.pre).map(({ done, pre, ...rest }) => rest) })).filter((ex) => ex.sets.length) })}>
          ✓ Terminer la séance ({fmtTime(elapsed)})
        </button>
        </div>
        <button style={{ ...S.linkBtn, width: "100%", padding: 12, marginTop: 4, color: "#ef4444", fontWeight: 600 }}
          onClick={() => { if (confirm("Abandonner cette séance ? Ta progression en cours sera perdue.")) onCancel(); }}>
          Abandonner la séance
        </button>
      </div>
    </div>
  );
}
