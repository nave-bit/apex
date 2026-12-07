// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import React, { useState } from "react";
import { safeDataImg } from "../lib/security.js";
import { AccountBox } from "./Account.jsx";
import { DataTab } from "./DataTab.jsx";
import { S } from "../styles.js";
import { THEMES, readImageCompressed } from "../theme/themes.jsx";

/* --------------------------- PARAMÈTRES ------------------------------ */
export function Settings({ profile, setProfile, dataTabProps, onResetOnboarding, account, setAccount }) {
  const [section, setSection] = useState(null);
  const bgInputRef = React.useRef(null);
  const [bgBusy, setBgBusy] = useState(false);
  const [bgErr, setBgErr] = useState("");
  const pickBg = async (e) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    setBgErr(""); setBgBusy(true);
    try {
      const dataUrl = await readImageCompressed(file, 1280, 0.72);
      if (!safeDataImg(dataUrl)) { setBgErr("Format d'image non pris en charge."); }
      else if (dataUrl.length > 3_500_000) { setBgErr("Image trop lourde même après compression. Essaie-en une plus petite."); }
      else setProfile({ ...profile, customBg: dataUrl });
    } catch { setBgErr("Impossible de charger cette image."); }
    setBgBusy(false);
  };
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
      <AccountBox account={account} />
      <section style={S.card}>
        <div style={S.cardTitle}>Mon profil</div>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10, marginTop: 10 }}>
          <label><span style={S.obLabel}>Pseudo</span><input value={profile.pseudo || ""} onChange={(e) => setProfile({ ...profile, pseudo: e.target.value })} style={S.input} /></label>
          <div style={{ display: "flex", gap: 10 }}>
            <label style={{ flex: 1 }}><span style={S.obLabel}>Taille (cm)</span><input inputMode="numeric" value={profile.height || ""} onChange={(e) => { const v = e.target.value.replace(/[^\d]/g, ""); setProfile({ ...profile, height: v ? Number(v) : null }); }} style={S.input} /></label>
            <label style={{ flex: 1 }}><span style={S.obLabel}>Âge</span><input inputMode="numeric" value={profile.age || ""} onChange={(e) => { const v = e.target.value.replace(/[^\d]/g, ""); setProfile({ ...profile, age: v ? Number(v) : null }); }} style={S.input} /></label>
          </div>
          <label><span style={S.obLabel}>Poids de corps (kg) — sert au calcul des rangs</span>
            <input inputMode="decimal" value={profile.bodyweight ?? ""} onChange={(e) => { const v = e.target.value.replace(",", "."); if (v === "" || /^\d*\.?\d*$/.test(v)) setProfile({ ...profile, bodyweight: v === "" ? "" : Number(v) }); }} style={S.input} /></label>
          {(() => {
            const w = Number(profile.bodyweight), h = Number(profile.height);
            const warns = [];
            if (w && (w < 35 || w > 200)) warns.push("Ce poids semble inhabituel.");
            if (w && h) { const bmi = w / ((h / 100) ** 2); if (bmi < 14 || bmi > 45) warns.push(`IMC = ${bmi.toFixed(0)} : vérifie taille et poids.`); }
            return warns.length ? <div style={{ ...S.suggBox, background: "#2a1d10", borderColor: "#5a3a1a", color: "#ffb55c" }}>⚠️ {warns.join(" ")} Un poids erroné fausse tous tes rangs.</div> : null;
          })()}
        </div>
      </section>

      <section style={S.card}>
        <div onClick={() => setSection(section === "data" ? null : "data")} style={{ display: "flex", justifyContent: "space-between", cursor: "pointer" }}>
          <span style={{ fontWeight: 700 }}>💾 Données & import/export</span><span style={{ opacity: 0.4 }}>{section === "data" ? "−" : "+"}</span>
        </div>
        {section === "data" && <div style={{ marginTop: 12 }}><DataTab {...dataTabProps} /></div>}
      </section>

      <section style={S.card}>
        <div onClick={() => setSection(section === "cgu" ? null : "cgu")} style={{ display: "flex", justifyContent: "space-between", cursor: "pointer" }}>
          <span style={{ fontWeight: 700 }}>📜 Conditions d'utilisation & confidentialité</span><span style={{ opacity: 0.4 }}>{section === "cgu" ? "−" : "+"}</span>
        </div>
        {section === "cgu" && (
          <div style={{ marginTop: 12, fontSize: 12.5, opacity: 0.7, lineHeight: 1.6 }}>
            <p><b>Confidentialité.</b> APEX stocke toutes tes données localement sur ton appareil (navigateur). Aucune donnée n'est envoyée à un serveur tant que tu n'actives pas de fonctionnalité de synchronisation. Tu peux exporter ou effacer tes données à tout moment.</p>
            <p><b>Données de santé.</b> Les estimations de rang, calories et macros sont indicatives et ne remplacent pas l'avis d'un professionnel de santé. Consulte un médecin avant tout programme intensif.</p>
            <p><b>Utilisation.</b> APEX est fourni « tel quel », sans garantie. Tu es responsable de l'exécution sûre des exercices. Les liens YouTube renvoient vers des contenus tiers.</p>
            <p style={{ opacity: 0.5 }}>APEX — application personnelle de suivi physique.</p>
          </div>
        )}
      </section>

      <section style={S.card}>
        <div style={{ fontWeight: 700, marginBottom: 4 }}>🎨 Apparence</div>
        <div style={{ fontSize: 12.5, opacity: 0.6, marginBottom: 12 }}>Choisis l'ambiance de couleur de l'application.</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {Object.entries(THEMES).map(([k, t]) => {
            const active = (profile.theme || "perle") === k;
            return (
              <button key={k} onClick={() => setProfile({ ...profile, theme: k })}
                style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", borderRadius: 10, cursor: "pointer",
                  border: active ? `2px solid ${t.accent}` : "1px solid #2a313d", background: t.bg, color: t.light ? "#1a1f28" : "#e8ecf2" }}>
                <span style={{ display: "flex", gap: 3 }}>
                  <span style={{ width: 12, height: 12, borderRadius: 3, background: t.card, border: "1px solid rgba(128,128,128,.3)" }} />
                  <span style={{ width: 12, height: 12, borderRadius: 3, background: t.accent }} />
                </span>
                <span style={{ fontSize: 12.5, fontWeight: 600 }}>{t.label}</span>
                {active && <span style={{ marginLeft: "auto", color: t.accent, fontWeight: 800 }}>✓</span>}
              </button>
            );
          })}
        </div>
      </section>

      <section style={S.card}>
        <div style={{ fontWeight: 700, marginBottom: 4 }}>🖼️ Fond d'écran</div>
        <div style={{ fontSize: 12.5, opacity: 0.6, marginBottom: 12 }}>Mets l'image de ton choix en fond de l'app. Un léger voile sombre est appliqué pour garder le texte lisible.</div>
        <input ref={bgInputRef} type="file" accept="image/*" onChange={pickBg} style={{ display: "none" }} />
        {profile.customBg ? (
          <div>
            <div style={{ position: "relative", width: "100%", height: 120, borderRadius: 12, overflow: "hidden", border: "1px solid #2a313d", marginBottom: 10 }}>
              <img src={safeDataImg(profile.customBg) || ""} alt="Fond actuel" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(rgba(13,16,21,0.45), rgba(13,16,21,0.62))" }} />
              <span style={{ position: "absolute", left: 10, bottom: 8, fontSize: 11, fontWeight: 700, color: "#fff", textShadow: "0 1px 3px rgba(0,0,0,.6)" }}>Aperçu du fond</span>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button style={S.btnGhost} disabled={bgBusy} onClick={() => bgInputRef.current?.click()}>{bgBusy ? "Chargement…" : "Changer l'image"}</button>
              <button style={{ ...S.btnGhost, color: "#ff6b6b" }} onClick={() => setProfile({ ...profile, customBg: null })}>Retirer le fond</button>
            </div>
          </div>
        ) : (
          <button style={{ ...S.btnPrimary, width: "100%", padding: 12 }} disabled={bgBusy} onClick={() => bgInputRef.current?.click()}>
            {bgBusy ? "Chargement…" : "Choisir une image"}
          </button>
        )}
        {bgErr && <div style={{ ...S.suggBox, background: "#2a1010", borderColor: "#5a1a1a", color: "#ff9b9b", marginTop: 10 }}>{bgErr}</div>}
      </section>

      <section style={S.card}>
        <div style={{ fontWeight: 700, marginBottom: 8 }}>⚙️ Avancé</div>
        <button style={{ ...S.btnGhost, width: "100%" }} onClick={onResetOnboarding}>Refaire la configuration initiale</button>
      </section>
    </div>
  );
}
