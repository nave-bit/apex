// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import React, { useState, useEffect } from "react";
import { ApexWordmark } from "../components/Logo.jsx";
import { GOALS } from "../data/nutrition.js";
import { MAX_IMPORT_BYTES } from "../lib/security.js";
import { parseHevy } from "./DataTab.jsx";
import { cleanPseudo, socialApi, socialErr } from "../social/api.js";
import { KEYFRAMES, S } from "../styles.js";

/* ----------------------- ONBOARDING (1er lancement) ------------------- */
export function Onboarding({ onDone, onImportHevy, account }) {
  const [step, setStep] = useState(0);
  const importRef = React.useRef();
  const [pendingProfile, setPendingProfile] = useState(null);
  const [pseudo, setPseudo] = useState("");
  const [sexe, setSexe] = useState("");
  const [age, setAge] = useState("");
  const [taille, setTaille] = useState("");
  const [poids, setPoids] = useState("");
  const [goal, setGoal] = useState("maintien");
  const num = (v, set) => (e) => { const x = e.target.value.replace(",", "."); if (x === "" || /^\d*\.?\d*$/.test(x)) set(x); };
  const canFinish = taille && poids;

  // Compte : pseudo public obligatoire et unique (vérifié en direct, puis réservé).
  const [pseudoState, setPseudoState] = useState("idle"); // idle | invalid | checking | ok | taken | error
  const [reserving, setReserving] = useState(false);
  useEffect(() => { // pseudo déjà réservé par ce compte (ex. reprise de l'inscription)
    if (!account) return; let dead = false;
    socialApi().then((a) => a && a.myProfile()).then((me) => { if (!dead && me?.pseudo) setPseudo((p) => p || me.pseudo); }).catch(() => {});
    return () => { dead = true; };
  }, [account?.id]);
  useEffect(() => {
    if (!account) return;
    const p = cleanPseudo(pseudo);
    if (p.length < 3) { setPseudoState(p ? "invalid" : "idle"); return; }
    setPseudoState("checking"); let dead = false;
    const t = setTimeout(async () => {
      try {
        const a = await socialApi(); if (!a) throw new Error("offline");
        const res = await a.search(p);
        if (dead) return;
        const taken = (res || []).some((r) => String(r?.pseudo || "").toLowerCase() === p.toLowerCase() && r?.id !== a.uid);
        setPseudoState(taken ? "taken" : "ok");
      } catch { if (!dead) setPseudoState("error"); }
    }, 450);
    return () => { dead = true; clearTimeout(t); };
  }, [pseudo, account?.id]);
  const reservePseudo = async () => {
    const p = cleanPseudo(pseudo);
    if (p.length < 3 || pseudoState === "taken") return;
    setReserving(true);
    try {
      const a = await socialApi(); if (!a) throw new Error("network");
      await a.saveProfile({ pseudo: p, share: false, stats: null }); // l'unicité est garantie par la base
      setPseudo(p); setStep(1);
    } catch (e) {
      const m = socialErr(e);
      if (/déjà pris/.test(m)) setPseudoState("taken");
      else { setPseudo(p); setStep(1); } // hors-ligne : le pseudo sera réservé à la prochaine synchro
    }
    setReserving(false);
  };
  const pseudoMsg = { invalid: ["#dc2626", "3 à 20 caractères : lettres, chiffres, _ . -"], checking: ["var(--muted-2,#8a92a0)", "Vérification…"],
    ok: ["#16a34a", "✓ Disponible"], taken: ["#dc2626", "✗ Ce pseudo est déjà pris"], error: ["#d97706", "Vérification impossible (connexion ?). Tu peux quand même essayer."] }[pseudoState];

  return (
    <div style={{ ...S.app, justifyContent: "center", padding: "0 18px" }}>
      <style>{KEYFRAMES}</style>
      <div style={{ maxWidth: 420, margin: "0 auto", width: "100%", padding: "40px 0" }}>
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}><ApexWordmark height={64} /></div>
          <div style={{ opacity: 0.55, fontSize: 14 }}>Mesure ton physique, monte en rang.</div>
        </div>

        {account && step === 0 && <div style={{ ...S.suggBox, marginBottom: 12, textAlign: "center" }}>✓ Connecté ({account.email}) — quelques questions pour personnaliser l'appli.</div>}
        {step === 0 && (
          <div style={{ ...S.card, display: "grid", gap: 14, animation: "fadeIn .3s" }}>
            <div style={{ fontWeight: 800, fontSize: 18 }}>Bienvenue 👋</div>
            <div style={{ opacity: 0.7, fontSize: 14, lineHeight: 1.5 }}>Quelques infos pour personnaliser tes rangs, tes calories et tes suggestions.{account ? "" : " Tout reste sur ton appareil."}</div>
            {account && (
              <div><span style={S.obLabel}>Ton pseudo (visible par tes amis)</span>
                <input style={S.input} value={pseudo} maxLength={20} autoCapitalize="none" autoCorrect="off" placeholder="ex. nave_92"
                  onChange={(e) => setPseudo(cleanPseudo(e.target.value))} />
                {pseudoMsg && <div style={{ fontSize: 12.5, fontWeight: 600, marginTop: 6, color: pseudoMsg[0] }}>{pseudoMsg[1]}</div>}
              </div>
            )}
            <div><span style={S.obLabel}>Sexe (pour l'estimation des calories)</span>
              <div style={{ display: "flex", gap: 8 }}>
                {[["homme","Homme"],["femme","Femme"],["autre","Ne pas préciser"]].map(([k, l]) => (
                  <button key={k} onClick={() => setSexe(k)} style={{ ...S.goalBtn, ...(sexe === k ? S.goalBtnActive : {}) }}>{l}</button>
                ))}
              </div></div>
            {!account && <div style={{ fontSize: 12, opacity: 0.5, lineHeight: 1.5 }}>💡 Tu pourras choisir un pseudo plus tard dans <b>Profil → Paramètres</b> (facultatif).</div>}
            {account ? (() => { const can = cleanPseudo(pseudo).length >= 3 && !["taken", "invalid", "checking"].includes(pseudoState) && !reserving;
              return <button style={{ ...S.btnPrimary, padding: 14, opacity: can ? 1 : 0.4 }} disabled={!can} onClick={reservePseudo}>{reserving ? "Un instant…" : "Continuer →"}</button>; })()
              : <button style={{ ...S.btnPrimary, padding: 14 }} onClick={() => setStep(1)}>Continuer →</button>}
          </div>
        )}

        {step === 1 && (
          <div style={{ ...S.card, display: "grid", gap: 14, animation: "fadeIn .3s" }}>
            <div style={{ fontWeight: 800, fontSize: 18 }}>Tes mensurations</div>
            <div style={{ display: "flex", gap: 10 }}>
              <label style={{ flex: 1 }}><span style={S.obLabel}>Âge</span><input inputMode="numeric" value={age} onChange={num(age, setAge)} placeholder="25" style={S.input} /></label>
              <label style={{ flex: 1 }}><span style={S.obLabel}>Taille (cm)</span><input inputMode="numeric" value={taille} onChange={num(taille, setTaille)} placeholder="178" style={S.input} /></label>
            </div>
            <label><span style={S.obLabel}>Poids de corps (kg)</span><input inputMode="decimal" value={poids} onChange={num(poids, setPoids)} placeholder="75" style={S.input} /></label>
            {(() => { const w = Number(poids), h = Number(taille); const warns = [];
              if (w && (w < 35 || w > 200)) warns.push("Ce poids semble inhabituel.");
              if (w && h) { const bmi = w / ((h / 100) ** 2); if (bmi < 14 || bmi > 45) warns.push("Vérifie taille et poids."); }
              return warns.length ? <div style={{ ...S.suggBox, background: "#2a1d10", borderColor: "#5a3a1a", color: "#ffb55c" }}>⚠️ {warns.join(" ")} Le poids sert au calcul de tes rangs.</div> : null;
            })()}
            <div><span style={S.obLabel}>Ton objectif</span>
              <div style={{ display: "flex", gap: 8 }}>
                {Object.entries(GOALS).map(([k, v]) => <button key={k} onClick={() => setGoal(k)} style={{ ...S.goalBtn, ...(goal === k ? S.goalBtnActive : {}) }}>{v.label}</button>)}
              </div></div>
            <div style={{ display: "flex", gap: 10 }}>
              <button style={S.btnGhost} onClick={() => setStep(0)}>← Retour</button>
              <button style={{ ...S.btnPrimary, flex: 1, padding: 14, opacity: canFinish ? 1 : 0.4 }} disabled={!canFinish}
                onClick={() => { setPendingProfile({ pseudo: pseudo.trim(), ...(account ? { publicPseudo: cleanPseudo(pseudo), shareStats: false } : {}), sexe, age: Number(age) || null, height: Number(taille) || null, bodyweight: Number(poids) || 75, goal }); setStep(2); }}>
                Continuer →
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div style={{ ...S.card, display: "grid", gap: 14, animation: "fadeIn .3s" }}>
            <div style={{ fontWeight: 800, fontSize: 18 }}>Importer tes séances ?</div>
            <div style={{ opacity: 0.7, fontSize: 14, lineHeight: 1.5 }}>Tu utilises déjà Hevy (ou une autre app) ? Importe ton historique pour démarrer avec ton vrai niveau, tes rangs et tes courbes. Sinon, tu pourras le faire plus tard dans Profil → Paramètres.</div>
            <input ref={importRef} type="file" accept=".csv" style={{ display: "none" }}
              onChange={() => { const f = importRef.current?.files?.[0]; if (!f) return; if (f.size > MAX_IMPORT_BYTES) { onDone(pendingProfile); return; } const rd = new FileReader(); rd.onload = () => { try { const { sessions } = parseHevy(rd.result); if (sessions.length) onImportHevy(sessions); } catch {} onDone(pendingProfile); }; rd.readAsText(f); }} />
            <button style={{ ...S.btnPrimary, padding: 14 }} onClick={() => importRef.current?.click()}>📥 Importer depuis Hevy (.csv)</button>
            <button style={{ ...S.btnGhost, padding: 12 }} onClick={() => onDone(pendingProfile)}>Commencer sans importer</button>
          </div>
        )}
      </div>
    </div>
  );
}
