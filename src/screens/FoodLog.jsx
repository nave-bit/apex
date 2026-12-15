/* ------------------ JOURNAL ALIMENTAIRE (ce que j'ai mangé) ------------------
   Saisie des aliments par repas, totaux du jour et ce qu'il reste à manger
   par rapport aux cibles calculées dans Nutrition (computeMacros). */
import { useMemo, useState } from "react";
import { FOODS, MEALS, cardioKcalOn, dayKey, entriesOf, needsProfileCheck, normalize, nutrientsFor, recentFoods, remaining, searchFoods, shiftDay, sumEntries } from "../data/foods.js";
import { uid } from "../lib/helpers.jsx";
import { S } from "../styles.js";
import { DayCoach, ProfileCheck } from "./NutritionCoach.jsx";

const COLORS = { kcal: "#ff5c8a", p: "#e0245e", c: "#27a3a3", f: "#c9a227" };
const inner = { background: "var(--inner,#0e1218)", borderRadius: 12, padding: "10px 12px" };
const smallBtn = { ...S.periodBtn, flex: "0 0 auto", minWidth: 0, padding: "6px 10px" };
const fmt = (x) => String(Math.round(x * 10) / 10).replace(".", ",");

function dayLabel(key) {
  const today = dayKey();
  if (key === today) return "Aujourd'hui";
  if (key === shiftDay(today, -1)) return "Hier";
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

function MacroBar({ label, eaten, target, unit, color }) {
  const left = Math.round((target - eaten) * 10) / 10;
  const pct = target > 0 ? Math.min(100, (eaten / target) * 100) : 0;
  const over = left < 0;
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: 13 }}>
        <span style={{ fontWeight: 700 }}><span style={{ display: "inline-block", width: 9, height: 9, borderRadius: 3, background: color, marginRight: 6 }} />{label}</span>
        <span style={{ fontVariantNumeric: "tabular-nums" }}><b>{fmt(eaten)}</b><span style={{ opacity: 0.5 }}> / {fmt(target)} {unit}</span></span>
      </div>
      <div style={{ height: 8, borderRadius: 99, background: "var(--field,#0e1218)", overflow: "hidden", marginTop: 5 }}>
        <div style={{ width: `${pct}%`, height: "100%", background: over ? "#ff6b6b" : color, transition: "width .3s" }} />
      </div>
      <div style={{ fontSize: 11.5, marginTop: 3, color: over ? "#ff6b6b" : undefined, opacity: over ? 1 : 0.6 }}>
        {over ? `Dépassé de ${fmt(-left)} ${unit}` : `Reste ${fmt(left)} ${unit}`}
      </div>
    </div>
  );
}

/* Panneau d'ajout : recherche → choix de la quantité → ajout. */
function AddFood({ meal, foodLog, myFoods, setMyFoods, onAdd, onClose }) {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState(null);
  const [grams, setGrams] = useState("100");
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState({ n: "", k: "", p: "", c: "", f: "" });
  const all = useMemo(() => [...(myFoods || []).filter((f) => f && !f.deleted), ...FOODS], [myFoods]);
  const results = useMemo(() => searchFoods(q, all), [q, all]);
  const recents = useMemo(() => recentFoods(foodLog), [foodLog]);
  const mealLabel = MEALS.find((m) => m.key === meal)?.label || "";

  const pick = (food, g) => { setPicked(food); setGrams(String(g || (food.u ? food.u[1] : 100))); };
  const saveCustom = () => {
    const num = (v) => Math.max(0, Number(String(v).replace(",", ".")) || 0);
    const n = draft.n.trim();
    if (!n) return;
    const p = num(draft.p), c = num(draft.c), f = num(draft.f);
    const k = num(draft.k) || Math.round(p * 4 + c * 4 + f * 9);
    const food = { id: `perso_${uid()}`, n: n.slice(0, 80), k, p, c, f, custom: true };
    setMyFoods((prev) => [food, ...(Array.isArray(prev) ? prev : [])].slice(0, 500));
    setCreating(false); setDraft({ n: "", k: "", p: "", c: "", f: "" });
    pick(food, 100);
  };

  if (picked) {
    const g = Math.max(0, Number(String(grams).replace(",", ".")) || 0);
    const v = nutrientsFor(picked, g);
    return (
      <div style={{ ...inner, marginTop: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
          <div style={{ fontWeight: 700 }}>{picked.n}</div>
          <button type="button" onClick={() => setPicked(null)} style={{ ...smallBtn }}>← Retour</button>
        </div>
        <div style={{ fontSize: 11.5, opacity: 0.5, marginTop: 2 }}>Pour 100 g : {picked.k} kcal · P {fmt(picked.p)} · G {fmt(picked.c)} · L {fmt(picked.f)}</div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10 }}>
          <input inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} aria-label="Quantité en grammes" style={{ ...S.logInput, flex: "0 0 96px" }} />
          <span style={{ opacity: 0.6, fontWeight: 600 }}>grammes</span>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
          {picked.u && <button type="button" onClick={() => setGrams(String(picked.u[1]))} style={smallBtn}>{picked.u[0]} ({picked.u[1]} g)</button>}
          {[50, 100, 200].map((x) => <button key={x} type="button" onClick={() => setGrams(String(x))} style={smallBtn}>{x} g</button>)}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 6, marginTop: 10, textAlign: "center" }}>
          {[["kcal", v.kcal, "kcal"], ["p", v.p, "Prot."], ["c", v.c, "Gluc."], ["f", v.f, "Lip."]].map(([k, val, l]) => (
            <div key={k} style={{ background: "var(--card,#141921)", borderRadius: 8, padding: "7px 2px" }}>
              <div style={{ fontWeight: 800, color: COLORS[k] }}>{k === "kcal" ? val : `${fmt(val)} g`}</div>
              <div style={{ fontSize: 10.5, opacity: 0.5 }}>{l}</div>
            </div>
          ))}
        </div>
        <button type="button" disabled={!g} onClick={() => onAdd(picked, g)}
                style={{ ...S.periodBtn, ...S.periodBtnOn, width: "100%", marginTop: 10, padding: "11px", fontSize: 14, fontWeight: 700, opacity: g ? 1 : 0.5 }}>
          Ajouter au {mealLabel.toLowerCase()}
        </button>
      </div>
    );
  }

  if (creating) {
    const field = (key, label, mode = "decimal") => (
      <label style={{ display: "block" }}><span style={S.obLabel}>{label}</span>
        <input inputMode={mode} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} style={S.input} />
      </label>
    );
    return (
      <div style={{ ...inner, marginTop: 10, display: "grid", gap: 8 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontWeight: 700 }}>Nouvel aliment</div>
          <button type="button" onClick={() => setCreating(false)} style={smallBtn}>Annuler</button>
        </div>
        <div style={{ fontSize: 11.5, opacity: 0.55 }}>Valeurs pour 100 g, comme sur l'étiquette. Les kcal sont calculées si tu les laisses vides.</div>
        <label style={{ display: "block" }}><span style={S.obLabel}>Nom</span>
          <input value={draft.n} onChange={(e) => setDraft({ ...draft, n: e.target.value })} style={S.input} placeholder="Ex. : Galettes de riz" /></label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {field("k", "Calories (kcal)")}{field("p", "Protéines (g)")}{field("c", "Glucides (g)")}{field("f", "Lipides (g)")}
        </div>
        <button type="button" disabled={!draft.n.trim()} onClick={saveCustom}
                style={{ ...S.periodBtn, ...S.periodBtnOn, width: "100%", padding: "11px", fontSize: 14, fontWeight: 700, opacity: draft.n.trim() ? 1 : 0.5 }}>
          Enregistrer l'aliment
        </button>
      </div>
    );
  }

  const row = (food, g, key) => (
    <button key={key} type="button" onClick={() => pick(food, g)}
            style={{ display: "flex", justifyContent: "space-between", gap: 8, width: "100%", textAlign: "left", background: "var(--card,#141921)", border: "1px solid var(--card-border,#1f2530)", borderRadius: 10, padding: "9px 11px", color: "var(--text,#e8ecf2)", cursor: "pointer" }}>
      <span style={{ minWidth: 0 }}>
        <span style={{ fontWeight: 600, fontSize: 13.5 }}>{food.n}</span>
        {food.custom && <span style={{ ...S.chip, fontSize: 10, marginLeft: 6, padding: "1px 6px" }}>perso</span>}
        <span style={{ display: "block", fontSize: 11, opacity: 0.5 }}>P {fmt(food.p)} · G {fmt(food.c)} · L {fmt(food.f)} pour 100 g{g ? ` · dernière fois ${g} g` : ""}</span>
      </span>
      <span style={{ fontSize: 12, opacity: 0.7, whiteSpace: "nowrap" }}>{food.k} kcal</span>
    </button>
  );

  return (
    <div style={{ ...inner, marginTop: 10 }}>
      <div style={{ display: "flex", gap: 8 }}>
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un aliment (riz, poulet, banane…)" style={S.input} aria-label="Rechercher un aliment" />
        <button type="button" onClick={onClose} style={smallBtn} aria-label="Fermer">✕</button>
      </div>
      <div style={{ display: "grid", gap: 6, marginTop: 8 }}>
        {q ? (
          results.length ? results.map((f) => row(f, null, f.id))
            : <div style={{ fontSize: 12.5, opacity: 0.6, padding: "4px 2px" }}>Aucun aliment trouvé pour « {q} ».</div>
        ) : recents.length > 0 && <>
          <div style={{ ...S.miniLabel, marginTop: 2 }}>Récents</div>
          {recents.map((r) => row(r.food, r.grams, normalize(r.food.n)))}
        </>}
        <button type="button" onClick={() => { setCreating(true); setDraft((d) => ({ ...d, n: q })); }} style={{ ...smallBtn, width: "100%", padding: "9px" }}>
          + Créer un aliment {q ? `« ${q} »` : "(valeurs de l'étiquette)"}
        </button>
      </div>
    </div>
  );
}

export function FoodLog({ macros: baseMacros, foodLog, setFoodLog, myFoods, setMyFoods, profile, setProfile, cardio, onAddCardio, bw }) {
  const [day, setDay] = useState(() => dayKey());
  const [checkOpen, setCheckOpen] = useState(false);
  const [adding, setAdding] = useState(null); // clé du repas en cours d'ajout
  const [editing, setEditing] = useState(null); // { id, grams }
  const today = dayKey();
  // Le cardio du jour augmente le budget (en glucides) : ce qui est brûlé peut être remangé.
  const burned = cardioKcalOn(cardio, day);
  const macros = burned > 0 ? { ...baseMacros, kcal: baseMacros.kcal + burned, carbs: baseMacros.carbs + Math.round(burned / 4) } : baseMacros;
  const entries = useMemo(() => entriesOf(foodLog, day), [foodLog, day]);
  const totals = sumEntries(entries);
  const left = remaining(macros, totals);
  const kcalPct = macros.kcal > 0 ? Math.min(100, (totals.kcal / macros.kcal) * 100) : 0;

  const add = (food, grams, meal = adding) => {
    const { id: _id, ...snap } = food; // copie de l'aliment : l'entrée reste juste même si l'aliment perso change
    const entry = { id: uid() + uid(), day, meal, at: Date.now(), grams, food: { ...snap, ref: food.id }, ...nutrientsFor(food, grams) };
    setFoodLog((prev) => [entry, ...(Array.isArray(prev) ? prev : [])]);
    setAdding(null);
    // Une fois par mois, au moment d'ajouter un aliment : poids & infos toujours à jour ?
    if (profile && setProfile && needsProfileCheck(profile)) setCheckOpen(true);
  };
  const logCardio = (a) => onAddCardio && onAddCardio({ type: a.cardio, distance: 0, minutes: a.minutes, kcal: a.kcal, pace: "—", speed: 0, unit: a.cardio === "natation" ? "m" : "km" });
  // Suppression « douce » : l'entrée reste marquée deleted pour que la synchro ne la fasse pas réapparaître.
  const remove = (id) => setFoodLog((prev) => prev.map((e) => (e.id === id ? { id: e.id, day: e.day, deleted: true, at: Date.now() } : e)));
  const saveGrams = () => {
    const g = Math.max(0, Number(String(editing.grams).replace(",", ".")) || 0);
    if (!g) { remove(editing.id); setEditing(null); return; }
    setFoodLog((prev) => prev.map((e) => (e.id === editing.id && e.food ? { ...e, grams: g, at: Date.now(), ...nutrientsFor(e.food, g) } : e)));
    setEditing(null);
  };
  const copyYesterday = () => {
    const prev = entriesOf(foodLog, shiftDay(day, -1));
    if (!prev.length) return;
    const now = Date.now();
    setFoodLog((log) => [...prev.map((e, i) => ({ ...e, id: uid() + uid(), day, at: now + i })), ...log]);
  };

  return (
    <section style={S.card}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <button type="button" onClick={() => { setDay(shiftDay(day, -1)); setAdding(null); }} style={smallBtn} aria-label="Jour précédent">‹</button>
        <div style={{ textAlign: "center" }}>
          <div style={S.miniLabel}>Ce que j'ai mangé</div>
          <div style={{ fontWeight: 800, fontSize: 15, textTransform: "capitalize" }}>{dayLabel(day)}</div>
        </div>
        <button type="button" disabled={day >= today} onClick={() => { setDay(shiftDay(day, 1)); setAdding(null); }} style={{ ...smallBtn, opacity: day >= today ? 0.3 : 1 }} aria-label="Jour suivant">›</button>
      </div>

      {/* Calories : mangé / cible / reste */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", textAlign: "center", marginTop: 14 }}>
        <div><div style={{ fontWeight: 800, fontSize: 20 }}>{totals.kcal}</div><div style={{ fontSize: 11, opacity: 0.55 }}>mangées</div></div>
        <div><div style={{ fontWeight: 800, fontSize: 26, color: left.kcal < 0 ? "#ff6b6b" : COLORS.kcal }}>{Math.abs(left.kcal)}</div><div style={{ fontSize: 11, opacity: 0.55 }}>{left.kcal < 0 ? "kcal en trop" : "kcal restantes"}</div></div>
        <div><div style={{ fontWeight: 800, fontSize: 20 }}>{macros.kcal}</div><div style={{ fontSize: 11, opacity: 0.55 }}>objectif</div></div>
      </div>
      <div style={{ height: 10, borderRadius: 99, background: "var(--field,#0e1218)", overflow: "hidden", marginTop: 10 }}>
        <div style={{ width: `${kcalPct}%`, height: "100%", background: left.kcal < 0 ? "#ff6b6b" : COLORS.kcal, transition: "width .3s" }} />
      </div>

      <div style={{ display: "grid", gap: 12, marginTop: 16 }}>
        <MacroBar label="Protéines" eaten={totals.p} target={macros.protein} unit="g" color={COLORS.p} />
        <MacroBar label="Glucides" eaten={totals.c} target={macros.carbs} unit="g" color={COLORS.c} />
        <MacroBar label="Lipides" eaten={totals.f} target={macros.fat} unit="g" color={COLORS.f} />
      </div>
      {burned > 0 && <div style={{ fontSize: 11.5, opacity: 0.6, marginTop: 10 }}>🔥 Objectif augmenté de {burned} kcal brûlées en cardio ce jour-là.</div>}

      <DayCoach totals={totals} targets={macros} left={left} bw={bw} isToday={day === today} hasEntries={entries.length > 0}
                onAddSnack={(food, g) => add(food, g, "collation")} onLogCardio={onAddCardio ? logCardio : null} />

      {/* Repas */}
      <div style={{ display: "grid", gap: 10, marginTop: 18 }}>
        {MEALS.map((m) => {
          const list = entries.filter((e) => e.meal === m.key).sort((a, b) => (a.at || 0) - (b.at || 0));
          const sub = sumEntries(list);
          return (
            <div key={m.key} style={{ border: "1px solid var(--card-border,#1f2530)", borderRadius: 14, padding: "10px 12px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <div>
                  <div style={{ fontWeight: 700, color: "#ff8fb0", fontSize: 13.5 }}>{m.label}</div>
                  {list.length > 0 && <div style={{ fontSize: 11, opacity: 0.55 }}>{sub.kcal} kcal · P {fmt(sub.p)} · G {fmt(sub.c)} · L {fmt(sub.f)}</div>}
                </div>
                {adding !== m.key && <button type="button" onClick={() => { setAdding(m.key); setEditing(null); }} style={smallBtn}>+ Ajouter</button>}
              </div>
              {list.map((e) => (
                <div key={e.id} style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 8 }}>
                  {editing?.id === e.id ? (
                    <>
                      <span style={{ flex: 1, minWidth: 0, fontSize: 13 }}>{e.food?.n}</span>
                      <input inputMode="decimal" autoFocus value={editing.grams} onChange={(ev) => setEditing({ ...editing, grams: ev.target.value })}
                             onKeyDown={(ev) => ev.key === "Enter" && saveGrams()} style={{ ...S.logInput, flex: "0 0 70px", height: 36 }} aria-label="Quantité en grammes" />
                      <span style={{ opacity: 0.6, fontSize: 12 }}>g</span>
                      <button type="button" onClick={saveGrams} style={{ ...smallBtn, ...S.periodBtnOn }}>OK</button>
                    </>
                  ) : (
                    <>
                      <button type="button" onClick={() => setEditing({ id: e.id, grams: String(e.grams) })} title="Modifier la quantité"
                              style={{ flex: 1, minWidth: 0, textAlign: "left", background: "none", border: "none", padding: 0, color: "inherit", cursor: "pointer" }}>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{e.food?.n} <span style={{ opacity: 0.5, fontWeight: 500 }}>· {fmt(e.grams)} g</span></div>
                        <div style={{ fontSize: 11, opacity: 0.5 }}>{e.kcal} kcal · P {fmt(e.p)} · G {fmt(e.c)} · L {fmt(e.f)}</div>
                      </button>
                      <button type="button" onClick={() => remove(e.id)} aria-label={`Supprimer ${e.food?.n || "l'aliment"}`}
                              style={{ background: "none", border: "none", color: "#ff6b6b", fontSize: 16, cursor: "pointer", padding: "4px 6px" }}>✕</button>
                    </>
                  )}
                </div>
              ))}
              {adding === m.key && <AddFood meal={m.key} foodLog={foodLog} myFoods={myFoods} setMyFoods={setMyFoods} onAdd={add} onClose={() => setAdding(null)} />}
            </div>
          );
        })}
      </div>
      {entries.length === 0 && entriesOf(foodLog, shiftDay(day, -1)).length > 0 && (
        <button type="button" onClick={copyYesterday} style={{ ...smallBtn, width: "100%", marginTop: 10, padding: "9px" }}>Reprendre les repas de la veille</button>
      )}
      {checkOpen && <ProfileCheck profile={profile} setProfile={setProfile} onClose={() => setCheckOpen(false)} />}
    </section>
  );
}
