// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { sanitizeJson } from "./security.js";
import { _wiping } from "./sync.js";

/* --------------------- PERSISTENCE (localStorage) --------------------- */
const mem = {};
export const store = {
  get(k, fb) { try { const v = window.localStorage.getItem(k); return v ? sanitizeJson(JSON.parse(v)) : (mem[k] ?? fb); } catch { return mem[k] ?? fb; } },
  set(k, val) { mem[k] = val; if (_wiping) return; try { window.localStorage.setItem(k, JSON.stringify(val)); } catch {} },
};
export const K = { profile: "apex_profile", lifts: "apex_lifts", routines: "apex_routines", history: "apex_history", prs: "apex_prs", xp: "apex_xp", cardio: "apex_cardio", onboarded: "apex_onboarded", exphotos: "apex_exphotos", exvids: "apex_exvids", gyms: "apex_gyms", lifetime: "apex_lifetime", goals: "apex_goals", ranks: "apex_ranks", exvariants: "apex_exvariants", food: "apex_food", myfoods: "apex_myfoods", customex: "apex_customex" };
