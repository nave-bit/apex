// Extrait de src/App.jsx (découpage automatique — logique inchangée).


/* ------------------------------- RGPD ---------------------------------- */
// Consentement explicite (art. 9 RGPD : données de santé) enregistré sur le compte Supabase
// (user_metadata), donc valable sur tous les appareils et prouvable.
const CONSENT_VERSION = 1;
export const PRIVACY_URL = "/confidentialite.html";
export const hasConsent = (user) => Number(user?.user_metadata?.apex_consent?.v || 0) >= CONSENT_VERSION;
export const consentPayload = () => ({ apex_consent: { v: CONSENT_VERSION, at: new Date().toISOString(), health: true, age15: true } });
