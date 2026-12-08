// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { safeDataImg } from "../lib/security.js";

/* -------------------------- NUTRITION --------------------------------- */
/* ============================ THÈMES ================================= */
export const THEMES = {
  perle:   { label: "🤍 Perle (défaut)", bg: "#f5f6fa", card: "#ffffff", accent: "#e0245e", accentGlow: "#c81d51", light: true, grad: "linear-gradient(180deg, #fafbfe 0%, #eef0f6 100%)" },
  nuit:    { label: "Nuit", bg: "#0d1015", card: "#141921", accent: "#e0245e", accentGlow: "#ff5c8a" },
  abysse:  { label: "Abysse", bg: "#0a0f1a", card: "#111a2b", accent: "#2f7bff", accentGlow: "#7ea8ff" },
  foret:   { label: "Forêt", bg: "#0b130f", card: "#121f17", accent: "#27a34a", accentGlow: "#5ce087" },
  braise:  { label: "Braise", bg: "#140b0a", card: "#1f1310", accent: "#ff6a1a", accentGlow: "#ffb55c" },
  amethyste: { label: "Améthyste", bg: "#100a18", card: "#1a1228", accent: "#8e44ec", accentGlow: "#c08bff" },
  carbone: { label: "Carbone", bg: "#0e0e10", card: "#17181b", accent: "#9aa0a8", accentGlow: "#d6dce4" },
  aurore:  { label: "Aurore", bg: "#0a1414", card: "#102020", accent: "#27a3a3", accentGlow: "#5ce0e0" },
  // --- Ambiances ---
  competition: { label: "🔥 Compétition", bg: "#120406", card: "#220a0e", accent: "#ff1f3d", accentGlow: "#ff6173", grad: "radial-gradient(1200px 600px at 50% -10%, #3a0a14 0%, #120406 60%)" },
  focus:    { label: "🎯 Focus", bg: "#0d1117", card: "#151b24", accent: "#3d7dd6", accentGlow: "#8fb8e8", grad: "linear-gradient(180deg, #0f141c 0%, #0a0d12 100%)" },
  neon:     { label: "⚡ Néon", bg: "#0a0613", card: "#160d26", accent: "#d61fff", accentGlow: "#ff5ef0", grad: "radial-gradient(900px 500px at 80% 0%, #2a0f44 0%, #0a0613 55%)" },
  ocean:    { label: "🌊 Océan", bg: "#06121a", card: "#0d2230", accent: "#15b8c7", accentGlow: "#5ce0e8", grad: "linear-gradient(180deg, #0a2230 0%, #06121a 100%)" },
  crepuscule: { label: "🌆 Crépuscule", bg: "#160a16", card: "#241023", accent: "#ff5e7e", accentGlow: "#ffb37a", grad: "linear-gradient(180deg, #2a1030 0%, #160a16 70%)" },
  or:       { label: "🏆 Or & Noir", bg: "#0e0c06", card: "#1c1810", accent: "#e8b13a", accentGlow: "#ffd778", grad: "radial-gradient(1000px 500px at 50% -10%, #2a2210 0%, #0e0c06 60%)" },
  // --- Clairs / chaleureux ---
  clair:   { label: "☀️ Clair", bg: "#f2f4f8", card: "#ffffff", accent: "#e0245e", accentGlow: "#ff5c8a", light: true },
  chaleureux: { label: "🤎 Chaleureux", bg: "#f4ece1", card: "#fffaf2", accent: "#c2691f", accentGlow: "#e8954a", light: true, grad: "linear-gradient(180deg, #f8f0e4 0%, #efe3d2 100%)" },
  menthe:  { label: "🌿 Menthe claire", bg: "#eef6f0", card: "#ffffff", accent: "#1f9e6a", accentGlow: "#46c994", light: true },
};
export function applyTheme(key) {
  const t = THEMES[key] || THEMES.perle;
  const root = document.documentElement.style;
  root.setProperty("--bg", t.bg);
  root.setProperty("--card", t.card);
  root.setProperty("--accent", t.accent);
  root.setProperty("--accent-glow", t.accentGlow);
  root.setProperty("--text", t.light ? "#1c2230" : "#e8ecf2");
  root.setProperty("--card-border", t.light ? "#e4e7ef" : "#1f2530");
  root.setProperty("--inner", t.light ? "#f4f6fa" : "#10151d");
  // Variables étendues (permettent aux thèmes clairs d'être VRAIMENT clairs partout)
  root.setProperty("--border", t.light ? "#d8dce6" : "#2a313d");       // bordures inputs/boutons
  root.setProperty("--field", t.light ? "#ffffff" : "#0e1218");        // fond des champs
  root.setProperty("--ghost", t.light ? "#eceef5" : "#1c2230");        // boutons secondaires / chips
  root.setProperty("--muted", t.light ? "#5a6272" : "#cdd4de");        // texte secondaire
  root.setProperty("--muted-2", t.light ? "#8a92a4" : "#8a92a0");      // texte tertiaire (onglets)
  root.setProperty("--shadow", t.light ? "0 1px 3px rgba(20,26,40,.08), 0 6px 18px rgba(20,26,40,.06)" : "none");
  root.setProperty("--header-grad", t.light
    ? `linear-gradient(180deg, ${t.bg} 70%, rgba(245,246,250,0))`
    : `linear-gradient(180deg, ${t.bg} 70%, rgba(13,16,21,0))`);
  root.setProperty("--sheet", t.light ? "#fafbfe" : "#0d1015");
  root.setProperty("--track", t.light ? "#e6e9f0" : "#1b1f27");        // fond des barres de progression
  root.setProperty("--chip-bg", t.light ? "#f1f3f8" : "rgba(255,255,255,.05)");        // fond du panneau de séance
  // couleurs sémantiques (validation, record, priorité) lisibles en clair comme en sombre
  root.setProperty("--ok-bg", t.light ? "rgba(38,150,88,.10)" : "#10201a");
  root.setProperty("--ok-text", t.light ? "#1d7a4a" : "#8fe0b0");
  root.setProperty("--ok-border", t.light ? "#bfe3cf" : "#1d3b2c");
  root.setProperty("--pr-bg", t.light ? "rgba(201,162,39,.12)" : "#1f1c10");
  root.setProperty("--pri-bg", t.light ? "rgba(232,177,58,.12)" : "#1f1c10");
  root.setProperty("--pri-text", t.light ? "#8a6a10" : "#f4d03f");
  root.setProperty("--pri-border", t.light ? "#e4cf94" : "#5a4a1a");
  try { document.body.style.background = t.grad || t.bg; } catch {}
  try { document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t.bg); } catch {}
}

// Lit un fichier image et renvoie un data URL compressé (pour le fond d'écran perso).
// On réduit la taille et la qualité pour ne pas saturer le stockage / la synchro.
/* Photo de profil : recadrage carré centré, 256 px, JPEG (~20-40 Ko). */
export function readAvatarSquare(file, size = 256, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        try {
          const side = Math.min(img.width, img.height);
          const sx = (img.width - side) / 2, sy = (img.height - side) / 2;
          const canvas = document.createElement("canvas");
          canvas.width = size; canvas.height = size;
          const g = canvas.getContext("2d");
          g.imageSmoothingQuality = "high";
          g.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          resolve(canvas.toDataURL("image/jpeg", quality));
        } catch (e) { reject(e); }
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
/* Miniature (96 × 96 px, JPEG) de la photo de profil, publiée pour les amis (chat). ≈ 5 Ko. */
export function avatarThumb(dataUrl, size = 96, quality = 0.8) {
  return new Promise((resolve) => {
    const src = safeDataImg(dataUrl);
    if (!src) return resolve(null);
    const img = new window.Image();
    img.onload = () => {
      try {
        const side = Math.min(img.width, img.height);
        const canvas = document.createElement("canvas");
        canvas.width = size; canvas.height = size;
        const g = canvas.getContext("2d");
        g.imageSmoothingQuality = "high";
        g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", quality));
      } catch { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
/* Pastille ronde : photo de profil, ou initiale du pseudo si aucune photo. */
export function ProfilePic({ profile, size = 40, onClick, title, ring }) {
  const src = safeDataImg(profile?.avatar);
  const letter = (profile?.pseudo || "A").trim().charAt(0).toUpperCase() || "A";
  return (
    <div onClick={onClick} title={title} role={onClick ? "button" : undefined}
         style={{ width: size, height: size, borderRadius: "50%", overflow: "hidden", flexShrink: 0,
                  cursor: onClick ? "pointer" : "default", background: "linear-gradient(135deg,#2a3242,#161b24)",
                  border: `2px solid ${ring || "rgba(255,255,255,.14)"}`, boxSizing: "border-box",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontWeight: 900, fontSize: size * 0.42, color: "#cfd6e2", lineHeight: 1, userSelect: "none" }}>
      {src ? <img src={src} alt="Photo de profil" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : letter}
    </div>
  );
}
export function readImageCompressed(file, maxSize = 1280, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        try {
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w; canvas.height = h;
          canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", quality));
        } catch (e) { reject(e); }
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
