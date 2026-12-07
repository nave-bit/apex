// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { useRef, useState } from "react";
import { EX_BY_KEY } from "../data/exercises.jsx";
import { scoreToRank } from "../data/tiers.js";
import { S } from "../styles.js";
import { readImageCompressed } from "../theme/themes.jsx";

/* ----------------------------- UI BITS -------------------------------- */
/* Mini schéma anatomique : silhouette avec le(s) muscle(s) ciblé(s) surligné(s).
   muscles = { muscleKey: poids }. La couleur reflète l'intensité du ciblage. */
const MUSCLE_REGIONS = {
  // coords approximatives sur une silhouette 44x60 (vue de face)
  pecs:    [[22,18,"M15,16 h14 v6 q-7,4 -14,0 z"]],
  epaules: [[22,15,"M11,15 a4,4 0 0,1 8,0 z"],[22,15,"M25,15 a4,4 0 0,1 8,0 z"]],
  biceps:  [[12,22,"M10,19 q-3,4 0,8 q3,-1 3,-4 z"],[32,22,"M34,19 q3,4 0,8 q-3,-1 -3,-4 z"]],
  triceps: [[11,23,"M9,20 q-2,4 0,7 z"],[33,23,"M35,20 q2,4 0,7 z"]],
  dos:     [[22,20,"M15,16 h14 v10 h-14 z"]],
  abdos:   [[22,30,"M17,25 h10 v12 h-10 z"]],
  quads:   [[17,42,"M15,36 q-2,8 1,14 q3,-1 3,-3 z"],[27,42,"M29,36 q2,8 -1,14 q-3,-1 -3,-3 z"]],
  ischios: [[17,44,"M15,38 q-2,8 1,13 z"],[27,44,"M29,38 q2,8 -1,13 z"]],
  fessiers:[[22,34,"M16,31 q6,4 12,0 v4 q-6,4 -12,0 z"]],
  mollets: [[17,53,"M16,49 q-2,5 0,8 z"],[27,53,"M28,49 q2,5 0,8 z"]],
};
// Vignette d'exercice : photo perso (image de profil) ou, à défaut, l'icône muscle.
// Si editable, on peut toucher pour prendre/choisir une photo (caméra ou galerie sur mobile).
export function ExoThumb({ exKey, photo, size = 44, editable = false, onPhoto }) {
  const inputRef = useRef(null);
  const meta = EX_BY_KEY[exKey];
  const pick = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try { const url = await readImageCompressed(f, 480, 0.72); onPhoto && onPhoto(exKey, url); } catch {}
  };
  return (
    <div onClick={editable ? () => inputRef.current && inputRef.current.click() : undefined}
         title={editable ? "Ajouter / changer la photo" : undefined}
         style={{ position: "relative", width: size, height: size, flexShrink: 0, cursor: editable ? "pointer" : "default", lineHeight: 0 }}>
      {photo ? (
        <div style={{ width: size, height: size, borderRadius: 12, overflow: "hidden", background: "#1c2230" }}>
          <img src={photo} alt={meta?.name || ""} draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        </div>
      ) : (
        <MuscleIcon muscles={meta?.muscles} size={size} />
      )}
      {editable && (
        <span style={{ position: "absolute", right: -4, bottom: -4, width: Math.max(16, size * 0.42), height: Math.max(16, size * 0.42),
                       borderRadius: "50%", background: "#e0245e", border: "2px solid #0d1015",
                       display: "flex", alignItems: "center", justifyContent: "center", fontSize: Math.max(9, size * 0.22), lineHeight: 1 }}>📷</span>
      )}
      {editable && <input ref={inputRef} type="file" accept="image/*" onChange={pick} style={{ display: "none" }} />}
    </div>
  );
}

export function MuscleIcon({ muscles, size = 44, color = "#ff5c8a" }) {
  const primary = Object.entries(muscles || {}).sort((a, b) => b[1] - a[1])[0]?.[0];
  return (
    <div style={{ width: size, height: size, borderRadius: 12, background: "#1c2230", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, overflow: "hidden" }}>
      <svg viewBox="0 0 44 60" width={size * 0.62} height={size * 0.84}>
        {/* silhouette */}
        <g fill="#2f3645">
          <circle cx="22" cy="8" r="5" />
          <path d="M14,14 h16 v18 q0,3 -3,3 h-10 q-3,0 -3,-3 z" />
          <path d="M14,15 l-5,2 q-2,1 -2,4 l1,8 h4 l1,-9 z" />
          <path d="M30,15 l5,2 q2,1 2,4 l-1,8 h-4 l-1,-9 z" />
          <path d="M16,35 h5 l-1,20 h-4 l-1,-15 z" />
          <path d="M28,35 h-5 l1,20 h4 l1,-15 z" />
        </g>
        {/* muscle ciblé surligné */}
        {primary && MUSCLE_REGIONS[primary]?.map((r, i) => (
          <path key={i} d={r[2]} fill={color} opacity="0.9" />
        ))}
      </svg>
    </div>
  );
}

/* Avatar silhouette face/dos avec muscles colorés selon le rang du muscle.
   muscleScores = { muscleKey: score 0..1 }. */
export function Avatar({ muscleScores, size = 230 }) {
  const [back, setBack] = useState(false);
  const col = (mk) => { const s = muscleScores[mk] || 0; return s > 0 ? scoreToRank(s).tier.glow : "#262c36"; };
  // Anatomie détaillée sur un canevas 200x340. Chaque muscle = plusieurs formes (gauche/droite, têtes).
  const FRONT = {
    epaules: ["M62,86 q-16,-2 -22,12 q-2,8 2,14 q8,-12 22,-14 z", "M138,86 q16,-2 22,12 q2,8 -2,14 q-8,-12 -22,-14 z"],
    pecs: ["M74,94 q14,10 25,9 v26 q-16,1 -27,-9 q-3,-14 2,-26 z", "M126,94 q-14,10 -25,9 v26 q16,1 27,-9 q3,-14 -2,-26 z"],
    abdos: ["M88,134 h11 v11 h-11 z", "M101,134 h11 v11 h-11 z", "M88,147 h11 v11 h-11 z", "M101,147 h11 v11 h-11 z", "M88,160 h11 v12 h-11 z", "M101,160 h11 v12 h-11 z", "M86,128 q14,5 28,0 v4 q-14,5 -28,0 z"],
    biceps: ["M52,112 q-7,14 -5,30 q6,2 11,-2 q-1,-15 4,-26 z", "M148,112 q7,14 5,30 q-6,2 -11,-2 q1,-15 -4,-26 z"],
    quads: ["M80,202 q-8,30 -3,58 q8,3 14,-1 q1,-30 1,-56 z", "M120,202 q8,30 3,58 q-8,3 -14,-1 q-1,-30 -1,-56 z", "M96,204 v54 q4,2 8,0 v-54 z"],
    mollets: ["M82,278 q-5,20 -1,38 q7,2 12,-1 q1,-18 -1,-36 z", "M118,278 q5,20 1,38 q-7,2 -12,-1 q-1,-18 1,-36 z"],
  };
  const BACK = {
    epaules: ["M62,86 q-16,-2 -22,12 q-2,8 2,14 q8,-12 22,-14 z", "M138,86 q16,-2 22,12 q2,8 -2,14 q-8,-12 -22,-14 z", "M82,90 q18,-6 36,0 l-3,12 q-15,-5 -30,0 z"],
    dos: ["M76,104 q12,8 24,7 v34 q-14,2 -24,-6 q-4,-18 0,-35 z", "M124,104 q-12,8 -24,7 v34 q14,2 24,-6 q4,-18 0,-35 z"],
    triceps: ["M52,112 q-8,15 -5,30 q6,2 11,-2 q-1,-16 4,-26 z", "M148,112 q8,15 5,30 q-6,2 -11,-2 q1,-16 -4,-26 z"],
    fessiers: ["M82,168 q9,8 18,7 v22 q-12,2 -20,-7 q-2,-12 2,-22 z", "M118,168 q-9,8 -18,7 v22 q12,2 20,-7 q2,-12 -2,-22 z"],
    ischios: ["M80,202 q-7,28 -2,52 q8,3 13,-1 q1,-28 0,-50 z", "M120,202 q7,28 2,52 q-8,3 -13,-1 q-1,-28 0,-50 z"],
    mollets: ["M82,276 q-5,22 -1,40 q7,2 12,-1 q1,-20 -1,-38 z", "M118,276 q5,22 1,40 q-7,2 -12,-1 q-1,-20 1,-38 z"],
  };
  const regions = back ? BACK : FRONT;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
      <svg viewBox="0 0 200 340" width={size} height={size * 1.35} style={{ filter: "drop-shadow(0 4px 14px rgba(0,0,0,.45))" }}>
        <defs>
          <linearGradient id="bodyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#222a36" /><stop offset="100%" stopColor="#1a202a" /></linearGradient>
        </defs>
        {/* corps de base anatomique */}
        <g fill="url(#bodyG)" stroke="#2e3644" strokeWidth="1.2">
          {/* tête + cou */}
          <circle cx="100" cy="40" r="22" />
          <path d="M90,58 h20 v10 q-10,5 -20,0 z" />
          {/* torse (trapèze épaules -> taille) */}
          <path d="M66,80 q34,-12 68,0 l-8,92 q-26,10 -52,0 z" />
          {/* bras gauche */}
          <path d="M66,82 l-20,8 q-9,5 -9,16 l9,50 q2,8 10,5 l8,-4 l8,-30 z" />
          {/* bras droit */}
          <path d="M134,82 l20,8 q9,5 9,16 l-9,50 q-2,8 -10,5 l-8,-4 l-8,-30 z" />
          {/* avant-bras G/D */}
          <path d="M46,156 l-6,40 q-1,7 6,7 h6 q5,0 5,-7 l2,-38 z" />
          <path d="M154,156 l6,40 q1,7 -6,7 h-6 q-5,0 -5,-7 l-2,-38 z" />
          {/* hanches/bassin */}
          <path d="M74,168 q26,10 52,0 l-2,24 q-24,10 -48,0 z" />
          {/* jambe gauche */}
          <path d="M76,190 q-2,60 0,86 l-2,42 q0,8 8,8 h6 q7,0 7,-8 l2,-128 z" />
          {/* jambe droite */}
          <path d="M124,190 q2,60 0,86 l2,42 q0,8 -8,8 h-6 q-7,0 -7,-8 l-2,-128 z" />
        </g>
        {/* muscles colorés selon le rang */}
        {Object.entries(regions).map(([mk, paths]) => paths.map((d, i) => (
          <path key={mk + i} d={d} fill={col(mk)} opacity="0.95" stroke="rgba(0,0,0,.25)" strokeWidth="0.6" />
        )))}
        {/* lignes de séparation pour le relief */}
        <g stroke="rgba(0,0,0,.18)" strokeWidth="0.8" fill="none">
          <line x1="100" y1="92" x2="100" y2="172" />
        </g>
      </svg>
      <button onClick={() => setBack(!back)} style={{ ...S.btnGhost, fontSize: 13 }}>🔄 {back ? "Voir de face" : "Voir de dos"}</button>
    </div>
  );
}
