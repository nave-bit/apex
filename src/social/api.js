// Accès aux données sociales (Supabase) et résumé public des stats.
// Séparé de Friends.jsx pour que l'écran Amis puisse être chargé à la demande.
import { CHAT_MAX } from "./Chat.jsx";
import { EX_BY_KEY, MUSCLES } from "../data/exercises.jsx";
import { bestPerfOf, fmt1RM, isPD, perfToScore, setValid } from "../lib/helpers.jsx";
import { BAD_KEYS, isPlainObj, safeAvatar, testHook } from "../lib/security.js";
import { getSupabase } from "../lib/supabase.js";


/* ====================== AMIS, CLASSEMENTS, DÉFIS =======================
   Données publiques (table profiles.stats) = un RÉSUMÉ, jamais l'historique :
   niveau, rangs (général / muscles / exos), records, et totaux par jour
   (volume, séances, séries) + meilleur 1RM par exo et par jour, sur 120 jours. */
export const SOCIAL_DAYS = 120;
export const dayKey = (d) => { const x = new Date(d); const p = (n) => String(n).padStart(2, "0"); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`; };
export function buildPublicStats({ history, lifts, bw, levelInfo, overall, muscleScores, exStats }) {
  const since = Date.now() - SOCIAL_DAYS * 864e5;
  const days = {}, exd = {};
  history.forEach((s) => {
    const t = +new Date(s.date); if (t < since) return; const k = dayKey(t);
    const d = days[k] || (days[k] = [0, 0, 0]); d[1] += 1;
    (s.exercises || []).forEach((se) => { const ex = EX_BY_KEY[se.key]; if (!ex || ex.custom) return; // exos perso : jamais publiés
      se.sets.forEach((st) => { if (!setValid(ex, st)) return; d[2] += 1; const load = isPD(ex, st) ? (bw || 0) + (Number(st.weight) || 0) : Number(st.weight) || 0; d[0] += Math.round(load * (Number(st.reps) || 0)); });
      const b = bestPerfOf(ex, se.sets, bw); if (b > 0) { const arr = exd[se.key] || (exd[se.key] = {}); arr[k] = Math.max(arr[k] || 0, Math.round(b * 10) / 10); }
    });
  });
  const ex = {};
  Object.entries(lifts).forEach(([key, rec]) => {
    const e = EX_BY_KEY[key]; if (!e || e.custom || !rec?.best1RM) return;
    const st = exStats[key];
    ex[key] = { s: Math.round(perfToScore(e, rec.best1RM, bw) * 1000) / 1000, b: Math.round(rec.best1RM * 10) / 10,
      ...(st?.maxW ? { w: st.maxW.weight, r: st.maxW.reps } : {}), ...(st?.maxS ? { t: st.maxS } : {}) };
  });
  const mus = {}; MUSCLES.forEach((m) => { if (muscleScores[m.key] > 0) mus[m.key] = Math.round(muscleScores[m.key] * 1000) / 1000; });
  return { v: 1, level: levelInfo.level, overall: Math.round(overall * 1000) / 1000, mus, ex, days, exd, n: history.length, at: Date.now() };
}
/* Stats publiques d'un AUTRE compte : non fiables -> nombres bornés uniquement. */
export function cleanPublicStats(st) {
  if (st == null) return st; // null/undefined = stats privées
  if (!isPlainObj(st)) return null;
  const num = (v, max = 1e7) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(n, max)) : 0; };
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  const numMap = (o, keyOk, max) => { const out = {}; if (isPlainObj(o)) for (const [k, v] of Object.entries(o).slice(0, 500)) if (!BAD_KEYS.has(k) && keyOk(k)) out[k] = num(v, max); return out; };
  const ex = {};
  if (isPlainObj(st.ex)) for (const [k, v] of Object.entries(st.ex).slice(0, 500)) {
    if (!EX_BY_KEY[k] || EX_BY_KEY[k].custom || !isPlainObj(v)) continue;
    ex[k] = { s: num(v.s, 100), b: num(v.b, 2000), ...(v.w != null ? { w: num(v.w, 2000), r: num(v.r, 1000) } : {}), ...(v.t != null ? { t: num(v.t, 1e5) } : {}) };
  }
  const days = {};
  if (isPlainObj(st.days)) for (const [k, v] of Object.entries(st.days).slice(0, 400)) if (DAY.test(k) && Array.isArray(v)) days[k] = [num(v[0], 1e8), num(v[1], 100), num(v[2], 1e4)];
  const exd = {};
  if (isPlainObj(st.exd)) for (const [k, v] of Object.entries(st.exd).slice(0, 500)) if (EX_BY_KEY[k] && !EX_BY_KEY[k].custom) exd[k] = numMap(v, (d) => DAY.test(d), 2000);
  return { v: 1, level: Math.round(num(st.level, 1000)), overall: num(st.overall, 100), mus: numMap(st.mus, (k) => MUSCLES.some((m) => m.key === k), 100),
    ex, days, exd, n: Math.round(num(st.n, 1e6)), at: num(st.at, 1e14) };
}
/* Valeur d'un participant pour un défi, à partir de ses stats publiques. */
export function challengeScore(ch, stats) {
  if (!stats) return null;
  const inRange = (k) => k >= ch.start_at && k <= ch.end_at;
  if (ch.metric === "e1rm") { const m = stats.exd?.[ch.ex_key] || {}; return Object.entries(m).reduce((a, [k, v]) => inRange(k) ? Math.max(a, v) : a, 0); }
  const idx = { volume: 0, sessions: 1, sets: 2 }[ch.metric];
  return Object.entries(stats.days || {}).reduce((a, [k, v]) => inRange(k) ? a + (v[idx] || 0) : a, 0);
}
export const METRICS = {
  volume: { label: "Le plus de volume", icon: "🏋️", fmt: (v) => `${Math.round(v).toLocaleString("fr-FR")} kg` },
  sessions: { label: "Le plus de séances", icon: "📅", fmt: (v) => `${v} séance${v > 1 ? "s" : ""}` },
  sets: { label: "Le plus de séries", icon: "🔁", fmt: (v) => `${v} série${v > 1 ? "s" : ""}` },
  e1rm: { label: "Meilleur 1RM sur un exo", icon: "🏆", fmt: (v, ch) => v ? fmt1RM(EX_BY_KEY[ch.ex_key], v) : "—" },
};

export const MSG_COLS_IMG = "id,sender,receiver,body,created_at,read_at,has_image";
export let MSG_COLS = MSG_COLS_IMG; // repli sans photos si chat-images.sql n'a pas encore été lancé
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/* Le chat n'est pas encore installé sur le serveur (supabase/chat.sql pas lancé) ? */
export const chatMissing = (e) => /PGRST202|PGRST205|42P01|chat_threads|relation .*messages/i.test(`${e?.code || ""} ${e?.message || ""}`);
/* Photos des amis -> { user_id: miniature validée }. Tolère l'absence de la fonction SQL (avatars.sql pas encore lancé). */
export async function loadFriendAvatars(a) {
  if (!a?.avatars) return {};
  try {
    const rows = await a.avatars();
    const out = Object.create(null);
    for (const r of Array.isArray(rows) ? rows : []) { const id = String(r?.user_id || ""); const img = safeAvatar(r?.avatar); if (id && img) out[id] = img; }
    return out;
  } catch { return {}; }
}

/* ---- Accès aux données (Supabase). En test : window.__APEX_SOCIAL__ fournit une version factice. ---- */
export async function socialApi() {
  const fakeSocial = testHook("__APEX_SOCIAL__"); if (fakeSocial) return fakeSocial;
  const sb = await getSupabase(); if (!sb) return null;
  const { data: { session } = {} } = await sb.auth.getSession(); const uid = session?.user?.id; if (!uid) return null;
  const chk = ({ data, error }) => { if (error) throw error; return data; };
  const api = {
    uid,
    myProfile: async () => chk(await sb.from("profiles").select("pseudo, share").eq("id", uid).maybeSingle()),
    // Stats envoyées seulement si l'utilisateur a choisi de les partager.
    saveProfile: async ({ pseudo, share, stats }) => chk(await sb.from("profiles").upsert({ id: uid, pseudo, share: !!share, stats: share ? stats : null, updated_at: new Date().toISOString() })),
    // Miniature de la photo de profil (null = retirée). Visible seulement par les amis (supabase/avatars.sql).
    saveAvatar: async (avatar) => chk(await sb.from("profiles").update({ avatar: avatar || null }).eq("id", uid)),
    avatars: async () => chk(await sb.rpc("friend_avatars")) || [],
    search: async (q) => chk(await sb.rpc("search_profiles", { q })) || [],
    overview: async () => chk(await sb.rpc("friends_overview")) || [],
    request: async (other) => chk(await sb.from("friendships").insert({ requester: uid, addressee: other })),
    accept: async (fid) => chk(await sb.from("friendships").update({ status: "accepted" }).eq("id", fid)),
    remove: async (fid) => chk(await sb.from("friendships").delete().eq("id", fid)),
    challenges: async () => {
      const list = chk(await sb.from("challenges").select("*").order("end_at", { ascending: false })) || [];
      return Promise.all(list.map(async (c) => ({ ...c, people: chk(await sb.rpc("challenge_people", { cid: c.id })) || [] })));
    },
    createChallenge: async (c, invite) => {
      const row = chk(await sb.from("challenges").insert({ ...c, owner: uid }).select().single());
      chk(await sb.from("challenge_members").insert({ challenge_id: row.id, user_id: uid, status: "joined" }));
      if (invite.length) chk(await sb.from("challenge_members").insert(invite.map((u) => ({ challenge_id: row.id, user_id: u, status: "invited" }))));
      return row;
    },
    join: async (cid) => chk(await sb.from("challenge_members").update({ status: "joined" }).eq("challenge_id", cid).eq("user_id", uid)),
    leave: async (cid) => chk(await sb.from("challenge_members").delete().eq("challenge_id", cid).eq("user_id", uid)),
    deleteChallenge: async (cid) => chk(await sb.from("challenges").delete().eq("id", cid)),
    // ---- Chat entre amis (tables et règles : supabase/chat.sql) ----
    threads: async () => chk(await sb.rpc("chat_threads")) || [],
    messages: async (other, before) => {
      if (!UUID_RE.test(other)) return [];
      let q = sb.from("messages").select(MSG_COLS)
        .or(`and(sender.eq.${uid},receiver.eq.${other}),and(sender.eq.${other},receiver.eq.${uid})`)
        .order("created_at", { ascending: false }).limit(50);
      if (before) q = q.lt("created_at", before);
      const r = await q;
      if (r.error && MSG_COLS === MSG_COLS_IMG && /has_image|42703/.test(`${r.error.code} ${r.error.message}`)) { MSG_COLS = "id,sender,receiver,body,created_at,read_at"; return api.messages(other, before); }
      return (chk(r) || []).reverse();
    },
    send: async (other, body, image) => {
      if (!UUID_RE.test(other)) throw new Error("Destinataire invalide");
      const row = { sender: uid, receiver: other, body: String(body || "").slice(0, CHAT_MAX) };
      if (image) row.image = image;
      try { return chk(await sb.from("messages").insert(row).select(MSG_COLS).single()); }
      catch (e) { if (image && /image|has_image|PGRST204|42703/i.test(`${e?.code} ${e?.message}`)) throw new Error("Les photos ne sont pas encore activées : lance supabase/chat-images.sql dans Supabase."); throw e; }
    },
    image: async (id) => chk(await sb.from("messages").select("image").eq("id", id).single())?.image || null,
    markRead: async (other) => UUID_RE.test(other) && chk(await sb.from("messages").update({ read_at: new Date().toISOString() }).eq("receiver", uid).eq("sender", other).is("read_at", null)),
    removeMessage: async (id) => chk(await sb.from("messages").delete().eq("id", id).eq("sender", uid)),
    // Temps réel : appelle onMsg(message) à chaque message reçu. Renvoie la fonction d'arrêt.
    subscribe: (onMsg) => {
      try {
        const ch = sb.channel(`apex-chat-${uid}`)
          .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `receiver=eq.${uid}` }, (p) => onMsg(p.new))
          .subscribe();
        return () => { try { sb.removeChannel(ch); } catch {} };
      } catch { return () => {}; }
    },
  };
  return api;
}
export const cleanPseudo = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, "_").replace(/[^A-Za-z0-9_.-]/g, "").slice(0, 20);
export const socialErr = (e) => { const m = String(e?.message || e || ""); if (e?.code === "23505" || /duplicate|unique/i.test(m)) return "Ce pseudo est déjà pris, choisis-en un autre."; if (/pseudo_format/.test(m)) return "Pseudo : 3 à 20 caractères, lettres, chiffres, _ . -"; if (/fetch|network/i.test(m)) return "Pas de connexion internet."; if (/relation .* does not exist|function .* does not exist|schema cache/i.test(m)) return "Les amis ne sont pas encore activés : colle le fichier supabase_amis.sql dans Supabase (SQL Editor)."; return m || "Erreur."; };
