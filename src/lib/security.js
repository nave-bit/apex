// Extrait de src/App.jsx (découpage automatique — logique inchangée).


/* ----------------------------- SÉCURITÉ -------------------------------- */
// Les points d'entrée de test (window.__APEX_*) ne sont actifs qu'en dev ou si le
// build est fait avec VITE_ENABLE_TEST_HOOKS=1. En production, un script tiers ne
// peut donc pas remplacer le client Supabase.
const TEST_HOOKS = !!(import.meta.env.DEV || import.meta.env.VITE_ENABLE_TEST_HOOKS === "1");
export const testHook = (name) => (TEST_HOOKS && typeof window !== "undefined" ? window[name] : undefined);

export const isPlainObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
export const BAD_KEYS = new Set(["__proto__", "prototype", "constructor"]);
// Copie profonde d'un JSON non fiable : supprime les clés dangereuses, limite la profondeur,
// la taille des chaînes et des listes (évite pollution de prototype et blocage de l'appli).
export function sanitizeJson(v, depth = 0) {
  if (depth > 12) return null;
  if (v === null || typeof v === "boolean") return v;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") return v.length > 4_000_000 ? v.slice(0, 4_000_000) : v;
  if (Array.isArray(v)) return v.slice(0, 20000).map((x) => sanitizeJson(x, depth + 1));
  if (typeof v === "object") {
    const out = {};
    let n = 0;
    for (const k of Object.keys(v)) {
      if (BAD_KEYS.has(k) || ++n > 5000) continue;
      out[k] = sanitizeJson(v[k], depth + 1);
    }
    return out;
  }
  return null;
}
export const YT_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
export const safeYtId = (id) => (typeof id === "string" && YT_ID_RE.test(id) ? id : null);
// N'accepte que des images encodées localement (data:image/...;base64) : pas d'URL externe
// (pistage) ni de caractères pouvant casser la règle CSS (injection).
const SAFE_IMG_RE = /^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+=*$/;
export const safeDataImg = (v) => (typeof v === "string" && v.length < 5_000_000 && SAFE_IMG_RE.test(v) ? v : null);
// Miniature de photo de profil d'un ami (donnée d'un autre compte) : image base64, 40 000 caractères max.
export const AVATAR_MAX = 40000;
export const safeAvatar = (v) => (typeof v === "string" && v.length <= AVATAR_MAX && safeDataImg(v) ? v : null);
// Neutralise les formules (=, +, -, @) quand un CSV est ouvert dans Excel / Sheets.
export const csvCell = (c) => { let t = String(c ?? ""); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
export const MAX_IMPORT_BYTES = 25 * 1024 * 1024;
