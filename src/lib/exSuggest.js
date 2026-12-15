/* ------------- Suggestions d'exercices perso à l'admin (pour être classés) -------------
   Avec un compte : enregistrées dans Supabase (table exercise_suggestions,
   voir supabase/exercise-suggestions.sql). Sans compte, ou si la table n'existe
   pas encore : repli par e-mail. */
import { getSupabase } from "./supabase.js";

export const SUGGESTION_EMAIL = "apexgymrank@gmail.com";

export const SUGGESTION_STATUS = {
  pending: { label: "En attente de validation", color: "#e0a030", icon: "⏳" },
  approved: { label: "Validé : classé au prochain lancement", color: "#2ea05a", icon: "✅" },
  rejected: { label: "Refusé", color: "#ff5c5c", icon: "✕" },
  mail: { label: "Proposé par e-mail", color: "#64748b", icon: "✉️" },
};

export function suggestionPayload(c, ex) {
  return {
    v: 1, loadType: ex.loadType, isTime: !!ex.isTime, perHand: !!ex.perHand,
    equipment: ex.equipment || null, muscles: ex.muscles, secondary: c.secondary || [], tips: ex.tips || [],
  };
}

/* Envoie (ou met à jour, tant qu'elle est en attente) la suggestion. */
export async function sendExerciseSuggestion(c, ex) {
  const sb = await getSupabase();
  if (!sb) return { ok: false, reason: "nodb" };
  try {
    const { data } = await sb.auth.getSession();
    if (!data?.session?.user?.id) return { ok: false, reason: "nodb" };
    const { error } = await sb.from("exercise_suggestions")
      .upsert({ user_id: data.session.user.id, ex_key: ex.key, name: ex.name, muscle: ex.primary, payload: suggestionPayload(c, ex) }, { onConflict: "user_id,ex_key" });
    if (error) return { ok: false, reason: "error", message: error.message };
    return { ok: true };
  } catch (e) { return { ok: false, reason: "error", message: String(e?.message || e) }; }
}

/* Statut de mes suggestions : { [ex_key]: { status, note } }, ou null si indisponible. */
export async function fetchMySuggestionStatuses() {
  const sb = await getSupabase(); if (!sb) return null;
  try {
    const { data, error } = await sb.from("exercise_suggestions").select("ex_key, status, admin_note, reviewed_at");
    if (error || !Array.isArray(data)) return null;
    return Object.fromEntries(data.map((r) => [r.ex_key, { status: r.status, note: r.admin_note || "", reviewedAt: r.reviewed_at || null }]));
  } catch { return null; }
}

/* Met à jour les fiches perso avec les statuts reçus. Renvoie la même liste si rien ne change. */
export function applySuggestionStatuses(list, statuses) {
  if (!statuses || !Array.isArray(list)) return list;
  let changed = false;
  const next = list.map((c) => {
    const st = statuses[c.key];
    if (!st || (c.suggestion?.status === st.status && (c.suggestion?.note || "") === st.note)) return c;
    changed = true;
    return { ...c, suggestion: { ...(c.suggestion || {}), status: st.status, note: st.note, at: c.suggestion?.at || Date.now() } };
  });
  return changed ? next : list;
}

/* Lien mailto prêt à envoyer (repli sans compte). */
export function suggestionMailto(c, ex, { pseudo, muscleLabel, loadLabel }) {
  const lines = [
    `Exercice : ${ex.name}`,
    `Clé : ${ex.key}`,
    `Muscle principal : ${muscleLabel(ex.primary)}`,
    `Répartition : ${Object.entries(ex.muscles).map(([m, w]) => `${muscleLabel(m)} ${Math.round(w * 100)} %`).join(", ")}`,
    `Type de charge : ${loadLabel}${ex.perHand ? " (charge par main)" : ""}`,
    `Mesure : ${ex.isTime ? "durée (secondes)" : "charge × répétitions"}`,
    ex.equipment ? `Matériel : ${ex.equipment}` : null,
    ex.tips?.length ? `Conseils : ${ex.tips.join(" / ")}` : null,
    "", `Pseudo : ${pseudo || "—"}`,
  ].filter((l) => l !== null);
  const subject = `[APEX] Exercice à valider — ${ex.name}`;
  return `mailto:${SUGGESTION_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
}
