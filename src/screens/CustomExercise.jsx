/* ------------------------- CRÉER UN EXERCICE PERSO -------------------------
   Ouvert depuis Exos (catalogue), l'éditeur de séance ou une séance en cours.
   L'exo perso n'est pas classé ; on peut le proposer à l'admin pour qu'il le devienne. */
import { useMemo, useState } from "react";
import { CUSTOM_PREFIX, EXERCISES, LOAD_TYPES, MUSCLES, customMuscles, customToExercise, muscleLabel } from "../data/exercises.jsx";
import { SUGGESTION_STATUS, sendExerciseSuggestion, suggestionMailto } from "../lib/exSuggest.js";
export { SUGGESTION_STATUS };
import { S } from "../styles.js";

const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
export const newCustomKey = () => CUSTOM_PREFIX + Array.from({ length: 10 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join("");

/* Exercice officiel au nom (presque) identique, pour éviter les doublons. */
export function findSimilarExercise(name) {
  const n = norm(name);
  if (n.length < 3) return null;
  return EXERCISES.find((e) => !e.custom && (norm(e.name) === n || (e.aliases || []).some((a) => norm(a) === n))) || null;
}


export function CustomExerciseSheet({ initial = {}, onSave, onClose, onUseExisting, profile, account, flash }) {
  const editing = !!initial.key;
  const [f, setF] = useState(() => ({
    name: initial.name || "", muscle: initial.muscle || "", secondary: initial.secondary || [],
    loadType: initial.loadType || "libre", perHand: !!initial.perHand, isTime: !!initial.isTime,
    equipment: initial.equipment || "", notes: initial.notes || "",
  }));
  const alreadySent = !!initial.suggestion?.status && initial.suggestion.status !== "rejected";
  const [propose, setPropose] = useState(!editing || !initial.suggestion);
  const [busy, setBusy] = useState(false);
  const [mailFor, setMailFor] = useState(null); // fiche enregistrée, à envoyer par e-mail
  const [err, setErr] = useState("");
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const similar = useMemo(() => (editing ? null : findSimilarExercise(f.name)), [f.name, editing]);
  const ok = f.name.trim().length >= 2 && !!f.muscle;
  const weights = f.muscle ? customMuscles(f.muscle, f.secondary) : {};

  const save = async () => {
    if (!ok) { setErr(!f.muscle ? "Choisis le muscle principal." : "Donne un nom à l'exercice."); return; }
    setBusy(true);
    const now = Date.now();
    const rec = {
      ...initial, id: initial.key || undefined, key: initial.key || newCustomKey(),
      name: f.name.trim().slice(0, 80), muscle: f.muscle, secondary: f.secondary.filter((m) => m !== f.muscle),
      loadType: f.loadType, perHand: f.loadType === "libre" && f.perHand, isTime: f.isTime,
      equipment: f.equipment.trim().slice(0, 60), notes: f.notes.trim().slice(0, 1000),
      createdAt: initial.createdAt || now, updatedAt: now,
    };
    rec.id = rec.key;
    const ex = customToExercise(rec);
    if (!ex) { setBusy(false); setErr("Fiche invalide."); return; }
    // Envoi à l'admin : à la création si coché, ou mise à jour d'une suggestion encore en attente.
    const shouldSend = (propose && !alreadySent) || initial.suggestion?.status === "pending";
    if (shouldSend) {
      const res = await sendExerciseSuggestion(rec, ex);
      if (res.ok) rec.suggestion = { status: "pending", at: now };
      else { onSave(rec, { keepOpen: true }); setBusy(false); setMailFor({ rec, ex }); return; }
    }
    onSave(rec);
    setBusy(false);
    flash && flash(editing ? "Exercice modifié ✓" : rec.suggestion ? "Exercice créé ✓ · proposé à l'admin" : "Exercice créé ✓");
  };

  if (mailFor) {
    const href = suggestionMailto(mailFor.rec, mailFor.ex, { pseudo: profile?.pseudo, muscleLabel, loadLabel: LOAD_TYPES[mailFor.ex.loadType]?.label || "Autre" });
    return (
      <div style={S.overlay}>
        <div style={{ ...S.sheet, padding: "16px 16px calc(22px + env(safe-area-inset-bottom))" }} role="dialog" aria-modal="true">
          <div style={S.sheetHandle} />
          <div style={{ fontWeight: 800, fontSize: 17 }}>Exercice enregistré ✓</div>
          <div style={{ fontSize: 13, opacity: 0.75, marginTop: 6, lineHeight: 1.5 }}>
            {account ? "La proposition n'a pas pu être envoyée automatiquement." : "Sans compte, la proposition se fait par e-mail."} Envoie-la à l'admin : le message est déjà prêt.
          </div>
          <a href={href} onClick={() => { onSave({ ...mailFor.rec, suggestion: { status: "mail", at: Date.now() } }); }}
             style={{ ...S.btnPrimary, display: "block", textAlign: "center", textDecoration: "none", marginTop: 14, padding: 13 }}>✉️ Envoyer la proposition</a>
          <button type="button" onClick={() => onSave(mailFor.rec)} style={{ ...S.btnGhost, width: "100%", marginTop: 8, padding: 12 }}>Plus tard</button>
        </div>
      </div>
    );
  }

  const chip = (on, onClick, label, color) => (
    <button type="button" onClick={onClick}
      style={{ ...S.chipBtn, ...(on ? { ...S.chipBtnOn, ...(color ? { background: color, borderColor: color } : {}) } : {}) }}>{label}</button>
  );
  return (
    <div style={S.overlay} onClick={onClose}>
      <div style={{ ...S.sheet, padding: "16px 16px calc(22px + env(safe-area-inset-bottom))" }} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Créer un exercice">
        <div style={S.sheetHandle} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div style={{ fontWeight: 900, fontSize: 18 }}>{editing ? "Modifier mon exercice" : "Créer un exercice"}</div>
          <button style={S.closeBtn} onClick={onClose} aria-label="Fermer">✕</button>
        </div>

        <label style={{ display: "block", marginTop: 12 }}><span style={S.obLabel}>Nom de l'exercice *</span>
          <input value={f.name} onChange={(e) => set("name", e.target.value.slice(0, 80))} placeholder="ex. Hip thrust à la machine" style={S.input} autoFocus={!editing} /></label>
        {similar && (
          <div style={{ ...S.suggBox, marginTop: 8, display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ flex: 1 }}>« {similar.name} » existe déjà et compte pour les rangs.</span>
            {onUseExisting && <button type="button" onClick={() => onUseExisting(similar.key)} style={{ ...S.btnGhost, padding: "5px 10px", fontSize: 12 }}>L'utiliser</button>}
          </div>
        )}

        <div style={{ marginTop: 14 }}><span style={S.obLabel}>Muscle principal *</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {MUSCLES.map((m) => chip(f.muscle === m.key, () => setF((p) => ({ ...p, muscle: m.key, secondary: p.secondary.filter((x) => x !== m.key) })), m.label))}
          </div></div>

        {f.muscle && <div style={{ marginTop: 14 }}><span style={S.obLabel}>Muscles secondaires (4 max)</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {MUSCLES.filter((m) => m.key !== f.muscle).map((m) => {
              const on = f.secondary.includes(m.key);
              return chip(on, () => set("secondary", on ? f.secondary.filter((x) => x !== m.key) : f.secondary.length < 4 ? [...f.secondary, m.key] : f.secondary), m.label);
            })}
          </div>
          <div style={{ fontSize: 11, opacity: 0.55, marginTop: 6 }}>
            Répartition : {Object.entries(weights).map(([m, w]) => `${muscleLabel(m)} ${Math.round(w * 100)} %`).join(" · ")}
          </div></div>}

        <div style={{ marginTop: 14 }}><span style={S.obLabel}>Type de charge</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {Object.entries(LOAD_TYPES).map(([k, t]) => chip(f.loadType === k, () => set("loadType", k), t.label, t.color))}
          </div>
          <div style={{ fontSize: 11, opacity: 0.55, marginTop: 6 }}>
            {f.loadType === "pdc" ? "Le poids saisi en séance sera un lest (0 = poids du corps seul)." : f.loadType === "autre" ? "Élastique, kettlebell, sac lesté… précise le matériel ci-dessous." : "Le poids saisi en séance est la charge soulevée."}
          </div>
          {f.loadType === "libre" && (
            <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, fontSize: 13 }}>
              <input type="checkbox" checked={f.perHand} onChange={(e) => set("perHand", e.target.checked)} /> Charge par main (haltères, kettlebells)
            </label>
          )}</div>

        <div style={{ marginTop: 14 }}><span style={S.obLabel}>Ce qu'on note en séance</span>
          <div style={{ display: "flex", gap: 6 }}>
            {chip(!f.isTime, () => set("isTime", false), "Charge × répétitions")}
            {chip(f.isTime, () => set("isTime", true), "Durée (secondes)")}
          </div></div>

        <label style={{ display: "block", marginTop: 14 }}><span style={S.obLabel}>Matériel (facultatif)</span>
          <input value={f.equipment} onChange={(e) => set("equipment", e.target.value.slice(0, 60))} placeholder="ex. machine hip thrust, élastique, TRX…" style={S.input} /></label>
        <label style={{ display: "block", marginTop: 12 }}><span style={S.obLabel}>Conseils d'exécution (facultatif, un par ligne)</span>
          <textarea value={f.notes} onChange={(e) => set("notes", e.target.value.slice(0, 1000))} rows={3} placeholder={"Dos plat\nPause 1 s en haut"}
            style={{ ...S.input, minHeight: 74, resize: "vertical", fontFamily: "inherit", lineHeight: 1.45 }} /></label>

        <div style={{ ...S.exoInner, marginTop: 14 }}>
          <div style={{ fontWeight: 700, fontSize: 13.5 }}>🏅 Classement</div>
          <div style={{ fontSize: 12, opacity: 0.7, marginTop: 3, lineHeight: 1.45 }}>
            Un exercice perso est suivi (records, progression, XP) mais <b>n'est pas classé</b> : il ne compte ni pour tes rangs ni dans les classements entre amis.
            S'il est validé par l'admin, il devient officiel et tes perfs comptent.
          </div>
          {alreadySent ? (
            <div style={{ fontSize: 12.5, marginTop: 8, color: SUGGESTION_STATUS[initial.suggestion.status]?.color }}>
              {SUGGESTION_STATUS[initial.suggestion.status]?.icon} {SUGGESTION_STATUS[initial.suggestion.status]?.label}
            </div>
          ) : (
            <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, fontSize: 13, fontWeight: 600 }}>
              <input type="checkbox" checked={propose} onChange={(e) => setPropose(e.target.checked)} /> Proposer à l'admin pour qu'il soit classé
            </label>
          )}
        </div>

        {err && <div style={{ fontSize: 12.5, color: "#ff6b6b", marginTop: 10 }}>{err}</div>}
        <button type="button" onClick={save} disabled={busy}
          style={{ ...S.btnPrimary, width: "100%", marginTop: 14, padding: 14, fontSize: 15, opacity: ok && !busy ? 1 : 0.5 }}>
          {busy ? "Enregistrement…" : editing ? "Enregistrer les modifications" : "Créer l'exercice"}
        </button>
      </div>
    </div>
  );
}
