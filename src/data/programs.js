// Extrait de src/App.jsx (découpage automatique — logique inchangée).


/* ===================== SÉANCES PRÉCONSTRUITES ======================== */
/* ====================== CALLISTHÉNIE ================================= */
/* Pour chaque figure : niveau + progressions (étapes pour la débloquer). */
export const CALISTHENICS = [
  { fig: "Pistol squat", level: "Débutant", emoji: "🦵", muscle: "Quadriceps / Équilibre",
    goal: "Squat complet sur une jambe.",
    steps: ["Squats sur boîte une jambe (3×6).", "Pistol assisté (TRX, poteau) (3×5).", "Mobilité cheville + équilibre.", "Négatives : descente lente sur une jambe."] },
  { fig: "L-sit", level: "Débutant", emoji: "📐", muscle: "Abdos / Triceps",
    goal: "Tenir l'L-sit 10 s, jambes tendues.",
    steps: ["Support hold (appui bras tendus) 20 s.", "Tuck L-sit (genoux pliés) 10 s.", "Une jambe tendue (alterne).", "Renforce la compression (relevés de jambes)."] },
  { fig: "Pull-up strict", level: "Débutant", emoji: "🆙", muscle: "Dos / Biceps",
    goal: "Réussir des tractions strictes propres.",
    steps: ["Tractions négatives, descente 5 s (3×5).", "Tractions assistées élastique (3×8).", "Dead hang 30 s pour la prise.", "Tractions strictes par petites séries."] },
  { fig: "Dips", level: "Débutant", emoji: "🔻", muscle: "Triceps / Pecs",
    goal: "Réussir 8 dips complets aux barres.",
    steps: ["Dips sur banc, pieds au sol (3×10).", "Dips négatifs aux barres (3×5).", "Dips assistés élastique (3×8).", "Tenue verrouillée en haut 10 s."] },

  { fig: "Muscle-up", level: "Intermédiaire", emoji: "💥", muscle: "Dos / Triceps / Explosivité",
    goal: "Passer de la traction au dip au-dessus de la barre.",
    steps: ["Tractions explosives poitrine à la barre (3×5).", "Dips lestés (3×6).", "Transition négative depuis l'appui.", "Muscle-up assisté élastique."] },
  { fig: "Handstand", level: "Intermédiaire", emoji: "🤸", muscle: "Épaules / Gainage",
    goal: "Tenir l'équilibre sur les mains 15 s.",
    steps: ["Pike push-up pour les épaules.", "Handstand au mur, ventre au mur, 30 s.", "Petits décollages du mur pour l'équilibre.", "Corrections aux doigts."] },
  { fig: "Front lever", level: "Intermédiaire", emoji: "➖", muscle: "Dos / Gainage",
    goal: "Tenir le corps horizontal sous la barre.",
    steps: ["Tuck front lever 10 s.", "Advanced tuck (dos plat).", "Une jambe tendue.", "Négatives front lever depuis l'inversé."] },
  { fig: "Pull-up lesté lourd", level: "Intermédiaire", emoji: "🏋️", muscle: "Dos / Force",
    goal: "Traction avec +30 % du poids de corps.",
    steps: ["Tractions strictes 3×8 propres d'abord.", "Ajoute du lest progressivement (+2,5 kg).", "Séries lourdes 4-6 reps.", "Travaille la prise (dead hang lesté)."] },

  { fig: "Muscle-up explosif", level: "Avancé", emoji: "🚀", muscle: "Explosivité / Dos / Triceps",
    goal: "Muscle-up strict puissant, sans élan, voire consécutifs.",
    steps: ["Muscle-up strict maîtrisé d'abord.", "Tractions explosives lestées.", "Dips profonds lestés.", "Enchaîne 2-3 muscle-ups consécutifs."] },
  { fig: "Planche (full planche)", level: "Avancé", emoji: "🛩️", muscle: "Épaules / Gainage extrême",
    goal: "Tenir le corps horizontal au-dessus du sol, bras tendus.",
    steps: ["Planche lean (bascule épaules en avant).", "Tuck planche.", "Advanced tuck planche.", "Straddle planche puis full planche."] },
  { fig: "L-sit to Handstand", level: "Avancé", emoji: "🔝", muscle: "Épaules / Compression / Force",
    goal: "Monter de l'L-sit jusqu'au poirier, bras tendus.",
    steps: ["L-sit solide 15 s + handstand au mur solide.", "Travail de compression (pancake, leg raises).", "Press to handstand jambes écartées (assisté).", "Press to handstand depuis l'L-sit, contrôlé."] },
  { fig: "Front lever complet", level: "Avancé", emoji: "📏", muscle: "Dos / Gainage extrême",
    goal: "Front lever jambes tendues, corps parfaitement horizontal.",
    steps: ["Advanced tuck solide 15 s.", "Une jambe tendue 10 s.", "Straddle front lever.", "Front lever complet + tractions en front lever."] },
  { fig: "Human flag (drapeau)", level: "Avancé", emoji: "🚩", muscle: "Obliques / Épaules / Dos",
    goal: "Corps horizontal accroché à un poteau vertical.",
    steps: ["Renforcement obliques et épaules.", "Support vertical sur barre, gainage latéral.", "Flag jambes pliées (tuck).", "Extension progressive jusqu'au drapeau complet."] },
];

export const PRESET_ROUTINES = [
  { id: "preset_fullbody", name: "Full Body Débutant", preset: true,
    desc: "Tout le corps en une séance, 3×/semaine. Idéal pour démarrer.",
    exercises: [
      { key: "squat", sets: 3, targetReps: 8, rest: 120 },
      { key: "bench", sets: 3, targetReps: 8, rest: 120 },
      { key: "row", sets: 3, targetReps: 10, rest: 90 },
      { key: "ohp_db", sets: 3, targetReps: 10, rest: 90 },
      { key: "legcurl", sets: 3, targetReps: 12, rest: 60 },
      { key: "plank", sets: 3, targetReps: 0, rest: 60 },
    ] },
  { id: "preset_push", name: "Push (Pecs/Épaules/Triceps)", preset: true,
    desc: "Jour de poussée, pour un programme Push/Pull/Legs.",
    exercises: [
      { key: "bench", sets: 4, targetReps: 6, rest: 150 },
      { key: "incline_db", sets: 3, targetReps: 10, rest: 90 },
      { key: "ohp", sets: 3, targetReps: 8, rest: 120 },
      { key: "latraise", sets: 4, targetReps: 15, rest: 60 },
      { key: "triext", sets: 3, targetReps: 12, rest: 60 },
      { key: "dips", sets: 3, targetReps: 10, rest: 90 },
    ] },
  { id: "preset_pull", name: "Pull (Dos/Biceps)", preset: true,
    desc: "Jour de tirage, pour un programme Push/Pull/Legs.",
    exercises: [
      { key: "deadlift", sets: 3, targetReps: 5, rest: 180 },
      { key: "pullup", sets: 4, targetReps: 8, rest: 120 },
      { key: "row", sets: 3, targetReps: 10, rest: 90 },
      { key: "facepull", sets: 3, targetReps: 15, rest: 60 },
      { key: "curl", sets: 3, targetReps: 10, rest: 60 },
      { key: "hammer", sets: 3, targetReps: 12, rest: 60 },
    ] },
  { id: "preset_legs", name: "Legs (Jambes complètes)", preset: true,
    desc: "Jour de jambes, pour un programme Push/Pull/Legs.",
    exercises: [
      { key: "squat", sets: 4, targetReps: 6, rest: 180 },
      { key: "rdl", sets: 3, targetReps: 8, rest: 120 },
      { key: "legpress", sets: 3, targetReps: 12, rest: 90 },
      { key: "legcurl", sets: 3, targetReps: 12, rest: 60 },
      { key: "calf", sets: 4, targetReps: 15, rest: 45 },
    ] },
  { id: "preset_upper", name: "Upper (Haut du corps)", preset: true,
    desc: "Haut du corps complet, pour un programme Upper/Lower.",
    exercises: [
      { key: "bench", sets: 4, targetReps: 8, rest: 120 },
      { key: "row", sets: 4, targetReps: 8, rest: 120 },
      { key: "ohp_db", sets: 3, targetReps: 10, rest: 90 },
      { key: "latpull", sets: 3, targetReps: 10, rest: 90 },
      { key: "curl", sets: 3, targetReps: 12, rest: 60 },
      { key: "triext", sets: 3, targetReps: 12, rest: 60 },
    ] },
  { id: "preset_glutes", name: "Fessiers & Ischios", preset: true,
    desc: "Focus chaîne postérieure et fessiers.",
    exercises: [
      { key: "hipthrust", sets: 4, targetReps: 10, rest: 120 },
      { key: "rdl", sets: 3, targetReps: 10, rest: 90 },
      { key: "lunge", sets: 3, targetReps: 12, rest: 75 },
      { key: "abduction", sets: 3, targetReps: 15, rest: 45 },
      { key: "gluteridge", sets: 3, targetReps: 15, rest: 60 },
    ] },
];

/* ========================= CARDIO (MET) ============================== */
/* Calories = MET × poids(kg) × heures. MET varie selon l'allure. */
export const CARDIO_TYPES = [
  { key: "marche", label: "Marche", icon: "🚶", baseMet: 3.5, paceMet: (kmh) => kmh < 4 ? 2.8 : kmh < 5.5 ? 3.5 : kmh < 6.5 ? 5.0 : 6.3, unit: "km" },
  { key: "course", label: "Course", icon: "🏃", baseMet: 9.8, paceMet: (kmh) => kmh < 8 ? 8.3 : kmh < 9.7 ? 9.8 : kmh < 11.3 ? 11.0 : kmh < 12.9 ? 11.8 : kmh < 14.5 ? 12.8 : 14.5, unit: "km" },
  { key: "velo", label: "Vélo", icon: "🚴", baseMet: 7.5, paceMet: (kmh) => kmh < 16 ? 4.0 : kmh < 19 ? 6.8 : kmh < 22.5 ? 8.0 : kmh < 26 ? 10.0 : 12.0, unit: "km" },
  { key: "natation", label: "Natation", icon: "🏊", baseMet: 7.0, paceMet: () => 7.0, unit: "m" },
];
export const CARDIO_BY_KEY = Object.fromEntries(CARDIO_TYPES.map((c) => [c.key, c]));
export function cardioStats(typeKey, distanceVal, minutes, bw) {
  const t = CARDIO_BY_KEY[typeKey]; if (!t || !minutes) return { kcal: 0, pace: "—", speed: 0 };
  const hours = minutes / 60;
  let distKm = typeKey === "natation" ? (Number(distanceVal) || 0) / 1000 : Number(distanceVal) || 0;
  const speed = distKm > 0 ? distKm / hours : 0;            // km/h
  const met = distKm > 0 ? t.paceMet(speed) : t.baseMet;
  const kcal = Math.round(met * (Number(bw) || 75) * hours);
  let pace = "—";
  if (distKm > 0 && typeKey !== "velo") {
    const minPerKm = minutes / distKm;
    pace = `${Math.floor(minPerKm)}:${String(Math.round((minPerKm % 1) * 60)).padStart(2, "0")} /km`;
  } else if (typeKey === "velo" && speed > 0) pace = `${speed.toFixed(1)} km/h`;
  return { kcal, pace, speed: Math.round(speed * 10) / 10, met };
}
