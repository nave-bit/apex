// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { useState, useEffect } from "react";
import { ytEmbed } from "../data/exercises.jsx";
import { safeYtId } from "../lib/security.js";
import { S } from "../styles.js";

/* Vidéo YouTube chargée seulement après un clic : aucune donnée n'est envoyée à Google avant. */
export function YtEmbed({ id, title, allow = "encrypted-media; picture-in-picture", onActivate }) {
  const [on, setOn] = useState(false);
  const vid = safeYtId(id);
  useEffect(() => { setOn(false); }, [vid]);
  if (!vid) return null;
  return (
    <div style={S.ytWrap}>
      {on ? (
        <iframe style={S.ytFrame} src={ytEmbed(vid)} title={title} frameBorder="0" allow={allow} allowFullScreen />
      ) : (
        <button onClick={() => { setOn(true); onActivate && onActivate(); }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: "none", cursor: "pointer",
          background: "linear-gradient(135deg,#1a1f29,#0d1015)", color: "#fff", display: "grid", placeItems: "center", alignContent: "center", gap: 8, padding: 16 }}>
          <span style={{ width: 58, height: 40, borderRadius: 10, background: "#ff0033", display: "grid", placeItems: "center", fontSize: 18 }}>▶</span>
          <span style={{ fontWeight: 700, fontSize: 14 }}>Charger la vidéo</span>
          <span style={{ fontSize: 11, opacity: 0.6, maxWidth: 280, lineHeight: 1.4 }}>En cliquant, YouTube (Google) recevra ton adresse IP.</span>
        </button>
      )}
    </div>
  );
}
