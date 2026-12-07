// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { testHook } from "./security.js";

/* ----------------------------- SUPABASE -------------------------------- */
// supabase est initialisé de façon lazy au 1er montage du composant AccountBox.
// Si les variables VITE_ ne sont pas définies, toute la section "Compte" est
// désactivée — l'app fonctionne normalement en mode local uniquement.
let _supabaseClient = null;
export async function getSupabase() {
  const fake = testHook("__APEX_FAKE_SB__"); if (fake) return fake; // tests automatisés uniquement
  if (_supabaseClient) return _supabaseClient;
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  try {
    // Module embarqué dans le build (version figée dans package.json) au lieu d'un CDN :
    // un CDN compromis ne peut plus injecter de code qui volerait mots de passe et sessions.
    const { createClient } = await import("@supabase/supabase-js");
    _supabaseClient = createClient(url, key);
    return _supabaseClient;
  } catch { return null; }
}
