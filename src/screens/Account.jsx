// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { useState, useEffect } from "react";
import { ApexSplashLogo, ApexWordmark } from "../components/Logo.jsx";
import { Seg } from "../components/Nav.jsx";
import { PRIVACY_URL, consentPayload } from "../lib/consent.js";
import { getSupabase } from "../lib/supabase.js";
import { setLocalOwner, signOutAndWipe, wipeLocalData } from "../lib/sync.js";
import { cleanPseudo, socialApi, socialErr } from "../social/api.js";
import { KEYFRAMES, S } from "../styles.js";

/* ------------------------- COMPTE / SYNCHRO (Supabase) ---------------- */
/* ========================= COMPTE / CONNEXION =========================
   Formulaire partagé (écran d'accueil + Profil › Réglages). La session est
   suivie au niveau de l'App : une fois connecté, on le reste à chaque ouverture. */
const frAuthError = (m = "") => {
  const s = String(m).toLowerCase();
  if (s.includes("invalid login")) return "E-mail ou mot de passe incorrect.";
  if (s.includes("already registered") || s.includes("already been registered")) return "Un compte existe déjà avec cet e-mail : connecte-toi.";
  if (s.includes("password should be") || s.includes("at least")) return "Mot de passe trop faible : 8 caractères minimum.";
  if (s.includes("email not confirmed")) return "Confirme d'abord ton e-mail (clique sur le lien reçu), puis reconnecte-toi.";
  if (s.includes("unable to validate email") || s.includes("invalid email")) return "Adresse e-mail invalide.";
  if (s.includes("rate limit") || s.includes("too many")) return "Trop de tentatives : réessaie dans quelques minutes.";
  if (s.includes("fetch") || s.includes("network")) return "Pas de connexion internet.";
  return m || "Erreur inconnue.";
};
function AuthForm({ initialMode = "signup", onSkip, compact = false }) {
  const [mode, setMode] = useState(initialMode); // signup | login | confirm | reset
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { kind: "err"|"ok", text }
  const [okHealth, setOkHealth] = useState(false);
  const [okAge, setOkAge] = useState(false);
  const submit = async () => {
    setMsg(null);
    if (mode === "signup" && (!okHealth || !okAge)) return setMsg({ kind: "err", text: "Coche les deux cases pour créer ton compte." });
    if (!/^\S+@\S+\.\S+$/.test(email)) return setMsg({ kind: "err", text: "Adresse e-mail invalide." });
    if (mode === "signup" && password.length < 8) return setMsg({ kind: "err", text: "Mot de passe : 8 caractères minimum." });
    if (mode === "login" && !password) return setMsg({ kind: "err", text: "Entre ton mot de passe." });
    const sb = await getSupabase(); if (!sb) return setMsg({ kind: "err", text: "Connexion indisponible pour le moment." });
    setBusy(true);
    try {
      if (mode === "login") {
        const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
        if (error) setMsg({ kind: "err", text: frAuthError(error.message) });
      } else if (mode === "signup") {
        const { data, error } = await sb.auth.signUp({ email: email.trim().toLowerCase(), password, options: { emailRedirectTo: window.location.origin, data: consentPayload() } });
        if (error) setMsg({ kind: "err", text: frAuthError(error.message) });
        // Un seul compte par e-mail : Supabase ne crée rien si l'adresse existe déjà, mais renvoie
        // un utilisateur « vide » (sans identité) pour ne pas révéler l'existence du compte.
        else if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0)
          setMsg({ kind: "err", text: "Un compte existe déjà avec cet e-mail : connecte-toi, ou utilise « Mot de passe oublié »." });
        else if (!data?.session) setMode("confirm"); // confirmation par e-mail activée dans Supabase
      } else if (mode === "reset") {
        const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
        setMsg(error ? { kind: "err", text: frAuthError(error.message) } : { kind: "ok", text: "E-mail envoyé : suis le lien pour choisir un nouveau mot de passe." });
      }
    } catch (e) { setMsg({ kind: "err", text: frAuthError(e?.message) }); }
    setBusy(false);
  };
  const google = async () => {
    const sb = await getSupabase(); if (!sb) return;
    const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
    if (error) setMsg({ kind: "err", text: "Google : " + frAuthError(error.message) });
  };
  if (mode === "confirm") return (
    <div style={{ display: "grid", gap: 12, textAlign: "center" }}>
      <div style={{ fontSize: 40 }}>📧</div>
      <div style={{ fontWeight: 800, fontSize: 17 }}>Confirme ton e-mail</div>
      <div style={{ fontSize: 13.5, opacity: 0.75, lineHeight: 1.5 }}>On t'a envoyé un lien à <b>{email}</b>. Clique dessus, puis reviens ici pour te connecter.</div>
      <button style={{ ...S.btnPrimary, padding: 13 }} onClick={() => { setMode("login"); setMsg(null); }}>J'ai confirmé, me connecter</button>
      {onSkip && <button style={{ ...S.btnGhost, padding: 12 }} onClick={onSkip}>Continuer sans attendre</button>}
      {onSkip && <div style={{ fontSize: 11.5, opacity: 0.55 }}>Tes données seront envoyées sur ton compte dès que tu te connecteras.</div>}
    </div>
  );
  return (
    <div style={{ display: "grid", gap: 10 }}>
      {!compact && <Seg items={[["signup", "Créer un compte"], ["login", "J'ai un compte"]]} value={mode === "reset" ? "login" : mode} onChange={(m) => { setMode(m); setMsg(null); }} />}
      <input style={S.input} type="email" inputMode="email" autoComplete="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
      {mode !== "reset" && (
        <div style={{ position: "relative" }}>
          <input style={{ ...S.input, paddingRight: 70 }} type={show ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"}
            placeholder={mode === "signup" ? "Mot de passe (8 caractères min.)" : "Mot de passe"} value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} />
          <button type="button" onClick={() => setShow((v) => !v)} style={{ position: "absolute", right: 6, top: 6, bottom: 6, ...S.linkBtn, fontSize: 12.5 }}>{show ? "Masquer" : "Afficher"}</button>
        </div>
      )}
      {mode === "signup" && <ConsentChecks okHealth={okHealth} setOkHealth={setOkHealth} okAge={okAge} setOkAge={setOkAge} />}
      {msg && <div style={{ fontSize: 13, lineHeight: 1.45, color: msg.kind === "err" ? "#dc2626" : "#16a34a", fontWeight: 600 }}>{msg.text}</div>}
      <button style={{ ...S.btnPrimary, padding: 14, opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={submit}>
        {busy ? "Un instant…" : mode === "login" ? "Se connecter" : mode === "signup" ? "Créer mon compte" : "Envoyer le lien"}
      </button>
      {mode !== "reset" && <button style={{ ...S.btnGhost, padding: 13, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }} onClick={google}>
        <span style={{ fontWeight: 900, color: "#4285f4" }}>G</span> Continuer avec Google</button>}
      {mode === "login" && <button style={{ ...S.linkBtn, fontSize: 12.5 }} onClick={() => { setMode("reset"); setMsg(null); }}>Mot de passe oublié ?</button>}
      {mode === "reset" && <button style={{ ...S.linkBtn, fontSize: 12.5 }} onClick={() => { setMode("login"); setMsg(null); }}>← Retour à la connexion</button>}
      <PrivacyLink />
    </div>
  );
}

/* --------------------------- RGPD : composants --------------------------- */
function PrivacyLink({ style }) {
  return <a href={PRIVACY_URL} target="_blank" rel="noopener" style={{ fontSize: 11.5, opacity: 0.6, textAlign: "center", color: "inherit", ...style }}>Politique de confidentialité & mentions légales</a>;
}
function CheckRow({ checked, onChange, children }) {
  return (
    <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 12.5, lineHeight: 1.45, cursor: "pointer", textAlign: "left" }}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} style={{ marginTop: 2, width: 18, height: 18, flexShrink: 0, accentColor: "#e0245e" }} />
      <span>{children}</span>
    </label>
  );
}
function ConsentChecks({ okHealth, setOkHealth, okAge, setOkAge }) {
  return (
    <div style={{ display: "grid", gap: 8, padding: "4px 2px" }}>
      <CheckRow checked={okHealth} onChange={setOkHealth}>
        J'accepte que mes données d'entraînement et de santé (poids, taille, mensurations, photos) soient enregistrées sur mon compte pour la synchronisation, comme expliqué dans la <a href={PRIVACY_URL} target="_blank" rel="noopener" style={{ color: "inherit", fontWeight: 700 }}>politique de confidentialité</a>. Je peux retirer mon accord à tout moment en supprimant mon compte.
      </CheckRow>
      <CheckRow checked={okAge} onChange={setOkAge}>J'ai 15 ans ou plus, ou un de mes parents a donné son accord.</CheckRow>
    </div>
  );
}
/* Compte sans consentement enregistré (connexion Google, ancien compte, autre appareil) :
   aucune donnée n'est envoyée tant que l'utilisateur n'a pas accepté. */
export function ConsentGate({ account, setAccount }) {
  const [okHealth, setOkHealth] = useState(false);
  const [okAge, setOkAge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const accept = async () => {
    if (!okHealth || !okAge) return setErr("Coche les deux cases pour continuer.");
    setBusy(true); setErr("");
    try {
      const sb = await getSupabase();
      const { data, error } = await sb.auth.updateUser({ data: consentPayload() });
      if (error) throw error;
      setAccount(data?.user || { ...account, user_metadata: { ...(account.user_metadata || {}), ...consentPayload() } });
    } catch (e) { setErr("Impossible d'enregistrer ton choix (connexion ?)."); }
    setBusy(false);
  };
  const refuse = async () => { const sb = await getSupabase(); await sb?.auth.signOut(); setAccount(null); }; // données sans compte conservées
  return (
    <div style={{ ...S.app, justifyContent: "center", padding: "0 18px" }}>
      <style>{KEYFRAMES}</style>
      <div style={{ maxWidth: 440, margin: "0 auto", width: "100%", padding: "calc(30px + env(safe-area-inset-top)) 0 30px" }}>
        <div style={{ ...S.card, display: "grid", gap: 12, animation: "fadeIn .3s" }}>
          <div style={{ fontSize: 34, textAlign: "center" }}>🔒</div>
          <div style={{ fontWeight: 800, fontSize: 18, textAlign: "center" }}>Tes données, ton choix</div>
          <div style={{ fontSize: 13, opacity: 0.75, lineHeight: 1.55 }}>
            Pour synchroniser ton compte <b>{account?.email}</b>, APEX enregistre tes séances, ton poids, tes mensurations et tes photos sur ses serveurs en Europe. Ce sont des données de santé : on a besoin de ton accord explicite.
          </div>
          <ConsentChecks okHealth={okHealth} setOkHealth={setOkHealth} okAge={okAge} setOkAge={setOkAge} />
          {err && <div style={{ color: "#dc2626", fontSize: 13, fontWeight: 600 }}>{err}</div>}
          <button style={{ ...S.btnPrimary, padding: 14, opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={accept}>{busy ? "Un instant…" : "J'accepte et je continue"}</button>
          <button style={{ ...S.btnGhost, padding: 12 }} onClick={refuse}>Refuser et me déconnecter</button>
          <div style={{ fontSize: 11.5, opacity: 0.55, textAlign: "center" }}>Si tu refuses, tu peux utiliser APEX sans compte : tes données restent seulement sur cet appareil.</div>
          <PrivacyLink />
        </div>
      </div>
    </div>
  );
}
/* Choix obligatoire d'un pseudo public unique pour un compte qui n'en a pas encore. */
export function PseudoGate({ account, initial, onDone }) {
  const [pseudo, setPseudo] = useState(() => cleanPseudo(initial || ""));
  const [state, setState] = useState("idle"); // idle | invalid | checking | ok | taken | error
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const p = cleanPseudo(pseudo);
    if (p.length < 3) { setState(p ? "invalid" : "idle"); return; }
    setState("checking"); let dead = false;
    const t = setTimeout(async () => {
      try {
        const a = await socialApi(); if (!a) throw new Error("offline");
        const res = await a.search(p); if (dead) return;
        setState((res || []).some((r) => String(r?.pseudo || "").toLowerCase() === p.toLowerCase() && r?.id !== a.uid) ? "taken" : "ok");
      } catch { if (!dead) setState("error"); }
    }, 450);
    return () => { dead = true; clearTimeout(t); };
  }, [pseudo]);
  const save = async () => {
    const p = cleanPseudo(pseudo); if (p.length < 3) return;
    setBusy(true);
    try { const a = await socialApi(); if (!a) throw new Error("network"); await a.saveProfile({ pseudo: p, share: false, stats: null }); onDone(p); }
    catch (e) { setState(/déjà pris/.test(socialErr(e)) ? "taken" : "error"); }
    setBusy(false);
  };
  const msg = { invalid: ["#dc2626", "3 à 20 caractères : lettres, chiffres, _ . -"], checking: ["var(--muted-2,#8a92a0)", "Vérification…"],
    ok: ["#16a34a", "✓ Disponible"], taken: ["#dc2626", "✗ Ce pseudo est déjà pris"], error: ["#d97706", "Impossible de vérifier (connexion ?). Réessaie."] }[state];
  const can = cleanPseudo(pseudo).length >= 3 && ["ok", "error"].includes(state) && !busy;
  return (
    <div style={{ ...S.app, justifyContent: "center", padding: "0 18px" }}>
      <style>{KEYFRAMES}</style>
      <div style={{ maxWidth: 420, margin: "0 auto", width: "100%", padding: "calc(30px + env(safe-area-inset-top)) 0 30px" }}>
        <div style={{ ...S.card, display: "grid", gap: 12, animation: "fadeIn .3s" }}>
          <div style={{ fontSize: 34, textAlign: "center" }}>🏷️</div>
          <div style={{ fontWeight: 800, fontSize: 18, textAlign: "center" }}>Choisis ton pseudo</div>
          <div style={{ fontSize: 13, opacity: 0.75, lineHeight: 1.55, textAlign: "center" }}>C'est le nom sous lequel tes amis te trouveront. Il doit être unique.<br /><span style={{ opacity: 0.7 }}>{account?.email}</span></div>
          <input style={S.input} value={pseudo} maxLength={20} autoCapitalize="none" autoCorrect="off" placeholder="ex. nave_92" onChange={(e) => setPseudo(cleanPseudo(e.target.value))} />
          {msg && <div style={{ fontSize: 12.5, fontWeight: 600, color: msg[0] }}>{msg[1]}</div>}
          <button style={{ ...S.btnPrimary, padding: 14, opacity: can ? 1 : 0.4 }} disabled={!can} onClick={save}>{busy ? "Un instant…" : "Valider"}</button>
        </div>
      </div>
    </div>
  );
}
/* Premier lancement : créer un compte, se connecter, ou continuer sans compte. */
export function Welcome({ onLocal }) {
  const [view, setView] = useState("choose"); // choose | signup | login
  return (
    <div style={{ ...S.app, justifyContent: "center", padding: "0 18px" }}>
      <style>{KEYFRAMES}</style>
      <div style={{ maxWidth: 420, margin: "0 auto", width: "100%", padding: "calc(30px + env(safe-area-inset-top)) 0 30px" }}>
        <div style={{ textAlign: "center", marginBottom: 22 }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}><ApexWordmark height={64} /></div>
          <div style={{ opacity: 0.6, fontSize: 14 }}>Mesure ton physique, monte en rang.</div>
        </div>
        {view === "choose" ? (
          <div style={{ ...S.card, display: "grid", gap: 10, animation: "fadeIn .3s" }}>
            <div style={{ fontWeight: 800, fontSize: 18 }}>Bienvenue 👋</div>
            <div style={{ fontSize: 13.5, opacity: 0.7, lineHeight: 1.5, marginBottom: 4 }}>Avec un compte, tu retrouves tes séances sur tous tes appareils et tu peux défier tes amis.</div>
            <button style={{ ...S.btnPrimary, padding: 15, fontSize: 15 }} onClick={() => setView("signup")}>Créer un compte</button>
            <button style={{ ...S.btnGhost, padding: 14, fontSize: 14.5 }} onClick={() => setView("login")}>J'ai déjà un compte</button>
            <button style={{ ...S.linkBtn, padding: 12, fontSize: 13.5, color: "var(--muted-2,#8a92a0)" }} onClick={onLocal}>Continuer sans compte</button>
            <div style={{ fontSize: 11.5, opacity: 0.5, textAlign: "center", marginTop: -4 }}>Tu pourras créer un compte plus tard dans Profil › Réglages.</div>
            <PrivacyLink />
          </div>
        ) : (
          <div style={{ ...S.card, display: "grid", gap: 12, animation: "fadeIn .3s" }}>
            <button style={{ ...S.linkBtn, justifySelf: "start", paddingLeft: 0 }} onClick={() => setView("choose")}>← Retour</button>
            <AuthForm initialMode={view} onSkip={onLocal} />
          </div>
        )}
      </div>
    </div>
  );
}
export function FullLoader({ text, onRetry, onSkip }) {
  return (
    <div style={{ ...S.app, justifyContent: "center", alignItems: "center", padding: 24, textAlign: "center" }}>
      <style>{KEYFRAMES}</style>
      <div style={{ animation: "float 2.4s ease-in-out infinite" }}><ApexSplashLogo size={150} /></div>
      <div style={{ marginTop: 16, fontWeight: 700, opacity: 0.75 }}>{text}</div>
      {onRetry && <button style={{ ...S.btnPrimary, marginTop: 16 }} onClick={onRetry}>Réessayer</button>}
      {onSkip && <button style={{ ...S.linkBtn, marginTop: 8 }} onClick={onSkip}>Continuer quand même</button>}
    </div>
  );
}

export function AccountBox({ account }) {
  const [enabled, setEnabled] = useState(null);
  useEffect(() => { getSupabase().then((c) => setEnabled(!!c)); }, []);
  if (enabled === false) return (
    <section style={{ ...S.card, marginBottom: 14 }}>
      <div style={S.cardTitle}>Compte & synchronisation</div>
      <div style={{ fontSize: 13, opacity: 0.6, marginTop: 8, lineHeight: 1.6 }}>La synchro entre appareils n'est pas disponible (pas de connexion ou service non configuré).</div>
    </section>
  );
  if (account) return (
    <section style={{ ...S.card, marginBottom: 14 }}>
      <div style={S.cardTitle}>Compte & synchronisation ✓</div>
      <div style={{ fontSize: 13, opacity: 0.7, marginTop: 6 }}>Connecté en tant que <strong>{account.email}</strong>. Tes données sont synchronisées automatiquement.</div>
      <button style={{ ...S.btnGhost, marginTop: 12 }} onClick={() => signOutAndWipe()}>Se déconnecter</button>
      <DeleteAccount />
      <PrivacyLink style={{ display: "block", marginTop: 12 }} />
    </section>
  );
  return (
    <section style={{ ...S.card, marginBottom: 14 }}>
      <div style={S.cardTitle}>Compte & synchronisation</div>
      <div style={{ fontSize: 13, opacity: 0.65, margin: "4px 0 12px", lineHeight: 1.5 }}>Crée un compte gratuit pour retrouver tes données sur tous tes appareils et ajouter des amis. Tes données actuelles seront envoyées sur le compte.</div>
      <AuthForm initialMode="signup" />
    </section>
  );
}

/* Droit à l'effacement : supprime le compte et TOUTES ses données en ligne (fonction SQL
   delete_my_account, voir supabase/rgpd.sql), et au choix les données de cet appareil. */
function DeleteAccount() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const run = async () => {
    const typed = prompt("Supprimer définitivement ton compte, tes séances, ton profil public, tes amis et tes défis en ligne ?\nCette action est irréversible.\n\nTape SUPPRIMER pour confirmer.");
    if ((typed || "").trim().toUpperCase() !== "SUPPRIMER") return;
    setBusy(true); setErr("");
    try {
      const sb = await getSupabase(); if (!sb) throw new Error("offline");
      const { error } = await sb.rpc("delete_my_account");
      if (error) throw error;
      const wipeLocal = confirm("Compte supprimé ✓\n\nEffacer aussi les données enregistrées sur cet appareil ?\n(OK = tout effacer, Annuler = les garder pour utiliser APEX sans compte)");
      await sb.auth.signOut().catch(() => {});
      if (wipeLocal) wipeLocalData(); else setLocalOwner(null); // données gardées = données sans compte
      window.location.reload();
    } catch (e) {
      setErr("La suppression a échoué. Réessaie avec une connexion, ou écris-nous (adresse dans la politique de confidentialité).");
      setBusy(false);
    }
  };
  return (
    <>
      <button style={{ ...S.btnGhost, marginTop: 8, color: "#dc2626", borderColor: "rgba(220,38,38,.35)", opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={run}>{busy ? "Suppression…" : "Supprimer mon compte et mes données"}</button>
      {err && <div style={{ color: "#dc2626", fontSize: 12.5, fontWeight: 600, marginTop: 6 }}>{err}</div>}
    </>
  );
}
