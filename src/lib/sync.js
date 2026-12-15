// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { mergeRanks } from "../ranks/engine.js";
import { isPlainObj, sanitizeJson } from "./security.js";
import { getSupabase } from "./supabase.js";

/* ----------------------- SYNCHRO CLOUD (apex_data) -------------------- */
// Clés localStorage synchronisées (doit rester aligné avec K + apex_measures).
const SYNC_KEYS = ["apex_profile","apex_lifts","apex_routines","apex_history","apex_prs","apex_xp","apex_cardio","apex_onboarded","apex_measures","apex_exphotos","apex_exvids","apex_gyms","apex_lifetime","apex_goals","apex_ranks","apex_exvariants","apex_food","apex_myfoods","apex_customex"];

const LOCAL_TS_KEY = "apex_updated_at"; // horodatage (ms) de la dernière modif locale

export function readLocalBundle() {
  const out = {};
  for (const k of SYNC_KEYS) {
    try { const v = window.localStorage.getItem(k); if (v != null) out[k] = sanitizeJson(JSON.parse(v)); } catch {}
  }
  return out;
}
export function writeLocalBundle(bundle) {
  if (!isPlainObj(bundle)) return false;
  bundle = sanitizeJson(bundle);
  let changed = false;
  for (const k of SYNC_KEYS) {
    if (!(k in bundle)) continue;
    const next = JSON.stringify(bundle[k]);
    if (window.localStorage.getItem(k) !== next) { window.localStorage.setItem(k, next); changed = true; }
  }
  return changed;
}
// Le paquet contient-il de vraies données ? (évite d'écraser du plein par du vide)
export function bundleHasData(bundle) {
  if (!bundle || typeof bundle !== "object") return false;
  for (const k of SYNC_KEYS) {
    const v = bundle[k];
    if (v == null) continue;
    if (Array.isArray(v) && v.length) return true;
    if (typeof v === "object" && !Array.isArray(v) && Object.keys(v).length) return true;
    if (typeof v === "number" && v > 0) return true;
    if (typeof v === "boolean" && v) continue; // onboarded seul ne compte pas
    if (typeof v === "string" && v && v !== "null" && v !== "{}" && v !== "[]") return true;
  }
  return false;
}
export function getLocalTs() { const n = Number(window.localStorage.getItem(LOCAL_TS_KEY)); return Number.isFinite(n) ? n : 0; }
export function setLocalTs(ms) { try { window.localStorage.setItem(LOCAL_TS_KEY, String(ms)); } catch {} }

/* Propriétaire des données enregistrées sur l'appareil : l'id du compte, ou rien (mode sans compte).
   Empêche qu'un nouveau compte récupère les données d'un autre compte sur le même appareil. */
const OWNER_KEY = "apex_owner";
export const getLocalOwner = () => { try { return window.localStorage.getItem(OWNER_KEY) || null; } catch { return null; } };
export const setLocalOwner = (id) => { try { id ? window.localStorage.setItem(OWNER_KEY, id) : window.localStorage.removeItem(OWNER_KEY); } catch {} };
export let _wiping = false; // bloque toute écriture locale pendant un effacement + rechargement
// Efface toutes les données APEX de l'appareil (pas la session de connexion).
export function wipeLocalData() {
  _wiping = true;
  try { Object.keys(window.localStorage).filter((k) => k.startsWith("apex_") && k !== "apex_notif_asked").forEach((k) => window.localStorage.removeItem(k)); } catch {}
  try { Object.keys(window.sessionStorage).filter((k) => k.startsWith("apex_")).forEach((k) => window.sessionStorage.removeItem(k)); } catch {}
}
// Déconnexion propre : envoie les dernières modifs, puis efface l'appareil.
export async function signOutAndWipe({ askConfirm = true } = {}) {
  if (askConfirm && !confirm("Se déconnecter ?\nTes données sont sauvegardées sur ton compte et seront retirées de cet appareil.")) return;
  const sb = await getSupabase(); if (!sb) return;
  try {
    const { data } = await sb.auth.getSession(); const uid = data?.session?.user?.id;
    if (uid && getLocalOwner() === uid) {
      const res = await cloudSync.push(sb, uid);
      if (!res.ok && !confirm("Impossible d'envoyer tes dernières modifications (pas de connexion ?).\nTe déconnecter quand même ? Elles seront perdues.")) return;
    }
  } catch {}
  await sb.auth.signOut().catch(() => {});
  wipeLocalData(); window.location.reload();
}

export const cloudSync = {
  async pull(client, userId) {
    const { data, error } = await client.from("apex_data").select("data, updated_at").eq("user_id", userId).maybeSingle();
    if (error) return { ok: false, error };
    return { ok: true, data: data?.data ?? null, updatedAt: data?.updated_at ? Date.parse(data.updated_at) : 0 };
  },
  async push(client, userId) {
    const bundle = readLocalBundle();
    const now = new Date();
    const { error } = await client.from("apex_data").upsert({ user_id: userId, data: bundle, updated_at: now.toISOString() });
    if (!error) { setLocalTs(now.getTime()); setLocalOwner(userId); }
    return { ok: !error, error };
  },
};

/* Fusion NON destructive des données locales et cloud.
   - Listes "journal" (séances créées, historique, cardio, mesures) : fusionnées par id/date,
     donc une séance créée n'est JAMAIS supprimée par une synchro ou une mise à jour.
   - Dictionnaires (lifts, prs, xp, photos) : union des clés, la version la plus récente l'emporte en cas de conflit.
   - Profil : version la plus récente. */
function unionBy(a, b, preferB) {
  const map = new Map();
  const keyOf = (x) => (x && (x.id != null ? x.id : (x.date != null ? x.date : null)));
  const extra = [];
  for (const side of [preferB ? a : b, preferB ? b : a]) {
    if (!Array.isArray(side)) continue;
    for (const x of side) { const k = keyOf(x); if (k != null) map.set(k, x); else if (x) extra.push(x); }
  }
  return [...map.values(), ...extra];
}
export function mergeBundles(localB, cloudB, cloudNewer) {
  localB = localB || {}; cloudB = cloudB || {};
  const mergeObj = (lo, co) => {
    const l = (lo && typeof lo === "object" && !Array.isArray(lo)) ? lo : {};
    const c = (co && typeof co === "object" && !Array.isArray(co)) ? co : {};
    return cloudNewer ? { ...l, ...c } : { ...c, ...l };
  };
  const out = {};
  for (const k of SYNC_KEYS) {
    const lv = localB[k], cv = cloudB[k];
    if (k === "apex_routines" || k === "apex_history" || k === "apex_cardio" || k === "apex_measures" || k === "apex_gyms" || k === "apex_goals" || k === "apex_food" || k === "apex_myfoods" || k === "apex_customex") {
      out[k] = unionBy(lv, cv, cloudNewer);
    } else if (k === "apex_lifts" || k === "apex_prs" || k === "apex_xp" || k === "apex_exphotos" || k === "apex_exvids" || k === "apex_exvariants") {
      out[k] = mergeObj(lv, cv);
    } else if (k === "apex_ranks") { // rangs : le plus haut l'emporte, journaux de défis réunis
      out[k] = mergeRanks(lv, cv);
    } else if (k === "apex_lifetime") { // pic d'XP cumulée : on garde le max (le niveau ne baisse jamais)
      out[k] = Math.max(Number(lv) || 0, Number(cv) || 0);
    } else if (k === "apex_onboarded") {
      out[k] = !!(lv || cv);
    } else { // apex_profile : la plus récente
      out[k] = cloudNewer ? (cv !== undefined ? cv : lv) : (lv !== undefined ? lv : cv);
    }
  }
  return out;
}
