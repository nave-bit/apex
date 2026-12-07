// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { useState, useEffect } from "react";

/* ============================== LOGO ================================== */
// Logos APEX (fichiers dans /public) :
//   logo-splash.webp   -> écrans de chargement
//   logo-wordmark.webp -> logo horizontal affiché dans l'appli
//   icon-*.png / apple-touch-icon.png -> icône sur le téléphone (manifest.json, index.html)
const LOGO_SPLASH = "/logo-splash.webp";
const LOGO_WORDMARK = "/logo-wordmark.webp";
export function ApexWordmark({ height = 24, style }) {
  return <img src={LOGO_WORDMARK} alt="APEX" draggable={false} style={{ height, width: "auto", display: "block", ...style }} />;
}
export function ApexSplashLogo({ size = 160, style }) {
  return (
    <div style={{ width: size, height: size, borderRadius: size * 0.18, background: "#000", display: "flex", alignItems: "center", justifyContent: "center", ...style }}>
      <img src={LOGO_SPLASH} alt="APEX" draggable={false} style={{ width: "72%", height: "auto", display: "block" }} />
    </div>
  );
}

export function SplashScreen({ onDone }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const t1 = setTimeout(() => setLeaving(true), 1950);   // commence le fondu
    const t2 = setTimeout(() => onDone && onDone(), 2450);  // retire l'écran
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);
  const skip = () => { setLeaving(true); setTimeout(() => onDone && onDone(), 320); };
  return (
    <div onClick={skip} role="button" aria-label="Passer"
      style={{
        position: "fixed", inset: 0, zIndex: 99999, cursor: "pointer",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10,
        background: "#000",
        opacity: leaving ? 0 : 1, transition: "opacity .42s ease",
        fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", textAlign: "center", padding: 24,
      }}>
      <style>{`
        @keyframes apxLogoIn { 0%{opacity:0;transform:translateY(16px) scale(.8)} 60%{opacity:1} 100%{opacity:1;transform:translateY(0) scale(1)} }
        @keyframes apxFloat { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-7px)} }
        @keyframes apxGlow { 0%,100%{filter:drop-shadow(0 0 8px rgba(110,150,255,.4))} 50%{filter:drop-shadow(0 0 26px rgba(110,150,255,.85))} }
        @keyframes apxWord { 0%{opacity:0;letter-spacing:16px} 100%{opacity:1;letter-spacing:3px} }
        @keyframes apxBar { 0%{width:0;opacity:0} 100%{width:130px;opacity:1} }
        @keyframes apxTag { 0%{opacity:0;transform:translateY(8px)} 100%{opacity:1;transform:translateY(0)} }
      `}</style>
      <div style={{ animation: "apxLogoIn .8s cubic-bezier(.2,.85,.25,1) both" }}>
        <img src={LOGO_SPLASH} alt="APEX" draggable={false}
             style={{ display: "block", width: "min(72vw, 300px)", height: "auto", animation: "apxFloat 3s ease-in-out .8s infinite" }} />
      </div>
      <div style={{ height: 2, marginTop: 6, borderRadius: 2, background: "linear-gradient(90deg, transparent, #a78bfa, transparent)", animation: "apxBar .8s ease .65s both" }} />
      <div style={{ fontSize: 15, fontWeight: 600, letterSpacing: 2, textTransform: "uppercase", color: "#a78bfa", animation: "apxTag .9s ease .95s both" }}>
        Deviens ta légende
      </div>
    </div>
  );
}
