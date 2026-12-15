/* --------------- NUTRITION : coach du jour + contrôle mensuel des infos --------------- */
import { useState } from "react";
import { burnSuggestions, snackSuggestions } from "../data/foods.js";
import { ACTIVITY, GOALS, KCAL_TOLERANCE } from "../data/nutrition.js";
import { store } from "../lib/storage.js";
import { S } from "../styles.js";

export const ZONE_COLORS = { zone: "#2ea05a", bas: "#e0a030", haut: "#ff5c5c" };
const fmt = (x) => String(Math.round(x * 10) / 10).replace(".", ",");
const box = (color) => ({ marginTop: 16, borderRadius: 14, padding: "12px 13px", border: `1px solid ${color}55`, background: `color-mix(in srgb, ${color} 12%, var(--card,#141921))` });
const smallBtn = { ...S.periodBtn, flex: "0 0 auto", minWidth: 0, padding: "6px 10px" };

/* Alerte + conseils selon la journée :
   - dépassement → activités (et durée) pour revenir à l'objectif ;
   - manque en fin de journée → petits en-cas qui comblent ce qui manque ;
   - sinon → confirmation « dans la zone ». */
export function DayCoach({ totals, targets, left, bw, isToday, hasEntries, onAddSnack, onLogCardio }) {
  const [showAll, setShowAll] = useState(false);
  const excess = -left.kcal;
  const tolKcal = Math.round(targets.kcal * KCAL_TOLERANCE);
  const lateEnough = !isToday || new Date().getHours() >= 16;

  if (excess > 0) {
    const strong = excess > tolKcal;
    const color = strong ? ZONE_COLORS.haut : ZONE_COLORS.bas;
    const list = burnSuggestions(excess, bw);
    const shown = showAll ? list : list.slice(0, 3);
    return (
      <div style={box(color)} role="alert">
        <div style={{ fontWeight: 800, fontSize: 14 }}>{strong ? "⚠️" : "ℹ️"} {strong ? "Objectif dépassé" : "Léger dépassement"} de {excess} kcal</div>
        <div style={{ fontSize: 12.5, opacity: 0.8, marginTop: 3 }}>
          {strong ? "Pour revenir à ton objectif, au choix :" : `Tu restes dans la zone (±${tolKcal} kcal). Pour revenir pile à l'objectif :`}
        </div>
        <div style={{ display: "grid", gap: 6, marginTop: 9 }}>
          {shown.map((a) => (
            <div key={a.key} style={{ display: "flex", alignItems: "center", gap: 10, background: "var(--card,#141921)", borderRadius: 10, padding: "8px 10px" }}>
              <span style={{ fontSize: 20 }} aria-hidden="true">{a.icon}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{a.minutes} min de {a.label.toLowerCase()}</div>
                <div style={{ fontSize: 11, opacity: 0.55 }}>≈ {a.kcal} kcal brûlées</div>
              </div>
              {isToday && a.cardio && onLogCardio && (
                <button type="button" onClick={() => onLogCardio(a)} style={smallBtn} title="Enregistrer dans Cardio">C'est fait ✓</button>
              )}
            </div>
          ))}
        </div>
        {list.length > 3 && <button type="button" onClick={() => setShowAll(!showAll)} style={{ ...smallBtn, marginTop: 8 }}>{showAll ? "Moins d'idées" : "Plus d'idées"}</button>}
        <div style={{ fontSize: 10.5, opacity: 0.5, marginTop: 8 }}>Estimation selon ton poids. Une journée au-dessus n'est pas grave : c'est la moyenne de la semaine qui compte.</div>
      </div>
    );
  }

  const deficit = left.kcal;
  if (deficit > tolKcal && lateEnough && hasEntries) {
    const snacks = snackSuggestions(left, targets);
    return (
      <div style={box(ZONE_COLORS.bas)}>
        <div style={{ fontWeight: 800, fontSize: 14 }}>🍽️ Il te manque {deficit} kcal{left.p > 15 ? ` et ${fmt(left.p)} g de protéines` : ""}</div>
        <div style={{ fontSize: 12.5, opacity: 0.8, marginTop: 3 }}>Quelques idées pour compléter ta journée :</div>
        <div style={{ display: "grid", gap: 6, marginTop: 9 }}>
          {snacks.map((s) => (
            <div key={s.food.id} style={{ display: "flex", alignItems: "center", gap: 10, background: "var(--card,#141921)", borderRadius: 10, padding: "8px 10px" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{s.food.n} <span style={{ opacity: 0.5, fontWeight: 500 }}>· {s.food.u && s.food.u[1] === s.grams ? s.food.u[0] : `${s.grams} g`}</span></div>
                <div style={{ fontSize: 11, opacity: 0.55 }}>{s.kcal} kcal · P {fmt(s.p)} · G {fmt(s.c)} · L {fmt(s.f)}</div>
              </div>
              <button type="button" onClick={() => onAddSnack(s.food, s.grams)} style={smallBtn}>+ Ajouter</button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (hasEntries && deficit <= tolKcal) {
    return (
      <div style={box(ZONE_COLORS.zone)}>
        <div style={{ fontWeight: 800, fontSize: 14 }}>✅ Dans la zone</div>
        <div style={{ fontSize: 12.5, opacity: 0.8, marginTop: 3 }}>
          {totals.kcal} kcal sur {targets.kcal} visées (±{tolKcal}). {left.p > 15 ? `Pense aux protéines : il en manque ${fmt(left.p)} g.` : "Continue comme ça !"}
        </div>
      </div>
    );
  }
  return null;
}

/* Fenêtre « Tes infos sont-elles à jour ? » : poids, taille, âge, sexe, activité, objectif. */
export function ProfileCheck({ profile, setProfile, onClose, title = "Tes infos sont-elles à jour ?", monthly = true }) {
  const [f, setF] = useState({
    bodyweight: String(profile.bodyweight ?? ""), height: String(profile.height ?? ""), age: String(profile.age ?? ""),
    sexe: profile.sexe || "", activity: ACTIVITY[profile.activity] ? profile.activity : "modere", goal: GOALS[profile.goal] ? profile.goal : "maintien",
  });
  const num = (k) => (e) => { const x = e.target.value.replace(",", "."); if (x === "" || /^\d*\.?\d*$/.test(x)) setF({ ...f, [k]: x }); };
  const now = Date.now();
  const save = () => {
    const bw = Number(f.bodyweight);
    const next = { ...profile, nutritionCheckAt: now, sexe: f.sexe, activity: f.activity, goal: f.goal };
    if (bw >= 30 && bw <= 300) next.bodyweight = bw;
    const h = Number(f.height); next.height = h >= 120 && h <= 230 ? h : profile.height ?? null;
    const a = Number(f.age); next.age = a > 10 && a < 100 ? a : profile.age ?? null;
    // Nouveau poids → ajouté aussi au suivi du poids (Profil › Mesures).
    if (next.bodyweight !== profile.bodyweight) {
      const m = store.get("apex_measures", []);
      store.set("apex_measures", [{ date: new Date(now).toISOString(), poids: next.bodyweight }, ...(Array.isArray(m) ? m : [])].slice(0, 200));
    }
    setProfile(next);
    onClose(true);
  };
  const keep = () => { setProfile({ ...profile, nutritionCheckAt: now }); onClose(false); };
  const choice = (key, options) => (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      {options.map(([k, l]) => <button key={k} type="button" onClick={() => setF({ ...f, [key]: k })} style={{ ...S.goalBtn, flex: "1 1 30%", fontSize: 12.5, ...(f[key] === k ? S.goalBtnActive : {}) }}>{l}</button>)}
    </div>
  );
  return (
    <div style={S.overlay} onClick={keep}>
      <div style={{ ...S.sheet, padding: "16px 16px calc(20px + env(safe-area-inset-bottom))" }} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <div style={S.sheetHandle} />
        <div style={{ fontWeight: 800, fontSize: 17 }}>{title}</div>
        <div style={{ fontSize: 12.5, opacity: 0.6, marginTop: 3 }}>
          {monthly ? "Petit contrôle mensuel : tes objectifs de calories et de macros sont calculés à partir de ces infos." : "Tes objectifs de calories et de macros sont calculés à partir de ces infos."}
        </div>
        <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8 }}>
            <label><span style={S.obLabel}>Poids (kg)</span><input inputMode="decimal" value={f.bodyweight} onChange={num("bodyweight")} style={S.input} /></label>
            <label><span style={S.obLabel}>Taille (cm)</span><input inputMode="numeric" value={f.height} onChange={num("height")} style={S.input} /></label>
            <label><span style={S.obLabel}>Âge</span><input inputMode="numeric" value={f.age} onChange={num("age")} style={S.input} /></label>
          </div>
          <div><span style={S.obLabel}>Sexe</span>{choice("sexe", [["homme", "Homme"], ["femme", "Femme"], ["autre", "Ne pas préciser"]])}</div>
          <div><span style={S.obLabel}>Activité</span>{choice("activity", Object.entries(ACTIVITY).map(([k, v]) => [k, v.label]))}
            <div style={{ fontSize: 11, opacity: 0.5, marginTop: 4 }}>{ACTIVITY[f.activity].hint}</div></div>
          <div><span style={S.obLabel}>Objectif</span>{choice("goal", Object.entries(GOALS).map(([k, v]) => [k, v.label]))}</div>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          {monthly && <button type="button" onClick={keep} style={{ ...S.goalBtn, flex: 1, padding: 12 }}>Rien n'a changé</button>}
          <button type="button" onClick={save} style={{ ...S.btnPrimary, flex: 1, padding: 12 }}>Enregistrer</button>
        </div>
      </div>
    </div>
  );
}
