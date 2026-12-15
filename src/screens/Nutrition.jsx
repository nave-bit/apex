/* ============================ NUTRITION ================================
   Onglet principal (barre du bas) avec 3 sous-onglets :
   Aujourd'hui (journal + alertes) · Suivi (graphique) · Objectif (cibles, infos, idées de repas). */
import { useState } from "react";
import { ACTIVITY, GOALS, MEAL_TIPS, NUTRITION_PLANS, buildMeals, computeMacros } from "../data/nutrition.js";
import { needsProfileCheck } from "../data/foods.js";
import { Seg } from "../components/Nav.jsx";
import { S } from "../styles.js";
import { FoodLog } from "./FoodLog.jsx";
import { ProfileCheck } from "./NutritionCoach.jsx";
import { NutritionTrend } from "./NutritionTrend.jsx";

export function Nutrition({ profile, setProfile, foodLog = [], setFoodLog, myFoods = [], setMyFoods, cardio = [], onAddCardio }) {
  const [sub, setSub] = useState("jour");
  const bw = Number(profile.bodyweight) || 75;
  const macros = computeMacros(bw, profile.goal, profile);
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
      <Seg items={[["jour", "Aujourd'hui"], ["suivi", "Suivi"], ["objectif", "Objectif"]]} value={sub} onChange={setSub} />
      {sub === "jour" && setFoodLog && <FoodLog macros={macros} foodLog={foodLog} setFoodLog={setFoodLog} myFoods={myFoods} setMyFoods={setMyFoods}
        profile={profile} setProfile={setProfile} cardio={cardio} onAddCardio={onAddCardio} bw={bw} />}
      {sub === "suivi" && <NutritionTrend foodLog={foodLog} targets={macros} />}
      {sub === "objectif" && <NutritionGoals profile={profile} setProfile={setProfile} macros={macros} bw={bw} />}
    </div>
  );
}

function NutritionGoals({ profile, setProfile, macros, bw }) {
  const meals = buildMeals(macros);
  const goalLabel = (GOALS[profile.goal] || GOALS.maintien).label;
  const [planIdx, setPlanIdx] = useState(0);
  const [openMeal, setOpenMeal] = useState(null);
  const [editInfos, setEditInfos] = useState(false);
  const plans = NUTRITION_PLANS[profile.goal] || NUTRITION_PLANS.maintien;
  const plan = plans[Math.min(planIdx, plans.length - 1)];
  const bars = [
    { label: "Protéines", g: macros.protein, kcal: macros.protein * 4, color: "#e0245e" },
    { label: "Glucides", g: macros.carbs, kcal: macros.carbs * 4, color: "#27a3a3" },
    { label: "Lipides", g: macros.fat, kcal: macros.fat * 9, color: "#c9a227" },
  ];
  const totalK = bars.reduce((a, m) => a + m.kcal, 0) || 1;
  const act = ACTIVITY[profile.activity] || ACTIVITY.modere;
  const lastCheck = Number(profile.nutritionCheckAt) || 0;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
      <section style={S.card}><div style={S.miniLabel}>Mon objectif</div>
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          {Object.entries(GOALS).map(([k, v]) => <button key={k} onClick={() => { setProfile({ ...profile, goal: k }); setPlanIdx(0); }} style={{ ...S.goalBtn, ...((GOALS[profile.goal] ? profile.goal : "maintien") === k ? S.goalBtnActive : {}) }}>{v.label}</button>)}
        </div></section>

      <section style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={S.cardTitle}>Cibles journalières</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: "#ff5c8a" }}>{macros.kcal} <span style={{ fontSize: 14, opacity: 0.6, fontWeight: 600 }}>kcal</span></div>
        </div>
        <div style={{ display: "flex", height: 12, borderRadius: 99, overflow: "hidden", marginTop: 14, gap: 2 }}>{bars.map((m) => <div key={m.label} style={{ width: `${(m.kcal / totalK) * 100}%`, background: m.color }} />)}</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 10, marginTop: 14 }}>
          {bars.map((m) => <div key={m.label} style={{ textAlign: "center" }}><div style={{ width: 10, height: 10, borderRadius: 3, background: m.color, margin: "0 auto 4px" }} /><div style={{ fontWeight: 800, fontSize: 18 }}>{m.g}g</div><div style={{ fontSize: 11, opacity: 0.55 }}>{m.label}</div></div>)}
        </div>
        <div style={{ fontSize: 11.5, opacity: 0.55, marginTop: 12, lineHeight: 1.45 }}>
          {macros.precise ? `Calculé avec ton poids (${bw} kg), ta taille, ton âge et ton activité (${act.label.toLowerCase()}).` : "Estimation au poids de corps : ajoute ta taille, ton âge et ton sexe pour un calcul plus précis."}
        </div>
      </section>

      <section style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div style={S.cardTitle}>Mes infos</div>
          <button type="button" onClick={() => setEditInfos(true)} style={{ ...S.periodBtn, flex: "0 0 auto" }}>Modifier</button>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
          {[`${bw} kg`, profile.height ? `${profile.height} cm` : "taille ?", profile.age ? `${profile.age} ans` : "âge ?", profile.sexe === "homme" ? "Homme" : profile.sexe === "femme" ? "Femme" : "sexe ?", `Activité : ${act.label.toLowerCase()}`].map((t) => <span key={t} style={S.chip}>{t}</span>)}
        </div>
        <div style={{ fontSize: 11.5, opacity: 0.5, marginTop: 8 }}>
          {lastCheck ? `Vérifiées le ${new Date(lastCheck).toLocaleDateString("fr-FR")}.` : "Jamais vérifiées."} {needsProfileCheck(profile) ? "L'appli te les redemandera au prochain aliment ajouté." : "Prochaine vérification dans un mois."}
        </div>
      </section>
      {editInfos && <ProfileCheck profile={profile} setProfile={setProfile} onClose={() => setEditInfos(false)} title="Mes infos" monthly={false} />}

      <section style={S.card}><div style={S.cardTitle}>Conseils {goalLabel.toLowerCase()}</div><ul style={S.tipList}>{(MEAL_TIPS[profile.goal] || MEAL_TIPS.maintien).map((t, i) => <li key={i} style={S.tipItem}>{t}</li>)}</ul></section>

      <section style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={S.cardTitle}>Routine alimentaire</div>
          <div style={{ fontSize: 12, opacity: 0.5 }}>{planIdx + 1}/{plans.length}</div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
          {plans.map((p, i) => <button key={i} onClick={() => setPlanIdx(i)} style={{ ...S.periodBtn, flex: "0 1 auto", minWidth: 0, whiteSpace: "normal", lineHeight: 1.2, ...(planIdx === i ? S.periodBtnOn : {}) }}>{p.n}</button>)}
        </div>
        <div style={{ fontSize: 11, opacity: 0.45, marginTop: 8 }}>Touche un repas pour voir le détail des macros.</div>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8, marginTop: 8 }}>
          {meals.map((meal, i) => {
            const open = openMeal === i;
            return (
              <div key={i} onClick={() => setOpenMeal(open ? null : i)} style={{ background: "var(--inner,#0e1218)", borderRadius: 10, padding: "11px 13px", cursor: "pointer" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <span style={{ fontWeight: 700, color: "#ff8fb0", fontSize: 13.5 }}>{meal.t}</span>
                  <span style={{ fontSize: 12, opacity: 0.6 }}>{meal.kcal} kcal</span>
                </div>
                <div style={{ fontSize: 13, opacity: 0.85, marginTop: 4, fontWeight: 600 }}>{plan.meals[i]}</div>
                {open ? (
                  <div style={{ marginTop: 10, display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr) minmax(0,1fr)", gap: 8 }}>
                    {[["Protéines", meal.p, meal.p * 4, "#e0245e"], ["Glucides", meal.c, meal.c * 4, "#27a3a3"], ["Lipides", meal.f, meal.f * 9, "#c9a227"]].map(([l, g, k, c]) => (
                      <div key={l} style={{ textAlign: "center", background: "var(--card,#141921)", borderRadius: 8, padding: "8px 4px" }}>
                        <div style={{ width: 8, height: 8, borderRadius: 2, background: c, margin: "0 auto 4px" }} />
                        <div style={{ fontWeight: 800, fontSize: 16 }}>{g}g</div>
                        <div style={{ fontSize: 10, opacity: 0.5 }}>{l}</div>
                        <div style={{ fontSize: 10, opacity: 0.4 }}>{k} kcal</div>
                      </div>
                    ))}
                    <div style={{ gridColumn: "1 / -1", fontSize: 11.5, opacity: 0.5 }}>Repère quantités : {meal.ex}</div>
                  </div>
                ) : (
                  <div style={{ fontSize: 11.5, opacity: 0.5, marginTop: 2 }}>P{meal.p} · G{meal.c} · L{meal.f} — toucher pour le détail</div>
                )}
              </div>
            );
          })}
        </div>
      </section>
      <div style={{ fontSize: 11, opacity: 0.4, textAlign: "center", lineHeight: 1.5 }}>Estimations selon ton poids de corps ({bw} kg). Adapte selon ton activité et consulte un professionnel pour un suivi personnalisé.</div>
    </div>
  );
}
