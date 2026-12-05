/* =========================================================================
   APEX — Chat entre amis
   - ChatThreads : liste des conversations (un ami par ligne, dernier message, non-lus)
   - ChatSheet   : la conversation en plein écran (bulles, envoi, suppression)
   Les données passent par `api` (socialApi dans App.jsx) ; la sécurité est dans
   supabase/chat.sql (on ne peut écrire qu'à un ami accepté).
   Les messages sont affichés comme du texte brut (jamais interprétés en HTML).
   ========================================================================= */
import React, { useEffect, useMemo, useRef, useState } from "react";

export const CHAT_MAX = 1000;
const ACCENT = "var(--accent,#e0245e)";

const fmtTime = (iso) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const fmtDay = (iso) => {
  const d = new Date(iso), t = new Date(); const y = new Date(); y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return "Aujourd'hui";
  if (d.toDateString() === y.toDateString()) return "Hier";
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
};
const fmtAgo = (iso) => {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return "à l'instant"; if (s < 3600) return `${Math.floor(s / 60)} min`;
  if (s < 86400) return fmtTime(iso);
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
};
/* Données venant d'autres comptes : on ne garde que des types attendus. */
export const cleanMessage = (m) => (m && m.id != null ? {
  id: m.id, sender: String(m.sender || ""), receiver: String(m.receiver || ""),
  body: String(m.body ?? "").slice(0, CHAT_MAX), created_at: String(m.created_at || new Date().toISOString()), read_at: m.read_at || null,
} : null);
export const cleanThread = (t) => ({
  other_id: String(t?.other_id || ""), pseudo: String(t?.pseudo ?? "").slice(0, 30), last_body: String(t?.last_body ?? "").slice(0, 140),
  last_at: t?.last_at || null, last_from_me: t?.last_from_me === true, unread: Math.max(0, Number(t?.unread) || 0),
});

const st = {
  row: { display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 12px", borderRadius: 14, border: "none", cursor: "pointer",
         background: "var(--inner,#f3f4f8)", color: "inherit", textAlign: "left", font: "inherit" },
  avatar: { width: 40, height: 40, borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
            fontWeight: 900, fontSize: 16, color: "#fff", background: "linear-gradient(135deg, #7c3aed, #e0245e)" },
  dot: { minWidth: 20, height: 20, padding: "0 6px", borderRadius: 10, background: ACCENT, color: "#fff", fontSize: 11.5, fontWeight: 800,
         display: "inline-flex", alignItems: "center", justifyContent: "center" },
  page: { position: "fixed", inset: 0, zIndex: 460, display: "flex", flexDirection: "column", background: "var(--bg,#f5f6fa)", color: "var(--text,#111)",
          fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" },
  head: { display: "flex", alignItems: "center", gap: 10, padding: "calc(10px + env(safe-area-inset-top)) 14px 10px",
          borderBottom: "1px solid color-mix(in srgb, var(--muted-2,#8a92a0) 20%, transparent)", background: "var(--card,#fff)" },
  back: { border: "none", background: "transparent", color: "inherit", fontSize: 26, lineHeight: 1, padding: "0 6px", cursor: "pointer" },
  list: { flex: 1, overflowY: "auto", padding: "12px 12px 8px", display: "flex", flexDirection: "column", gap: 4 },
  day: { alignSelf: "center", fontSize: 11.5, fontWeight: 700, opacity: 0.55, margin: "10px 0 4px", textTransform: "capitalize" },
  bubble: { maxWidth: "78%", padding: "8px 12px", borderRadius: 18, fontSize: 14.5, lineHeight: 1.4, whiteSpace: "pre-wrap", wordBreak: "break-word" },
  foot: { display: "flex", gap: 8, alignItems: "flex-end", padding: "8px 10px calc(8px + env(safe-area-inset-bottom))",
          borderTop: "1px solid color-mix(in srgb, var(--muted-2,#8a92a0) 20%, transparent)", background: "var(--card,#fff)" },
  input: { flex: 1, resize: "none", maxHeight: 120, minHeight: 42, padding: "10px 14px", borderRadius: 21, fontSize: 15, lineHeight: 1.35, font: "inherit",
           border: "1px solid color-mix(in srgb, var(--muted-2,#8a92a0) 35%, transparent)", background: "var(--inner,#f3f4f8)", color: "inherit", outline: "none" },
  send: { width: 42, height: 42, borderRadius: "50%", border: "none", flexShrink: 0, fontSize: 18, fontWeight: 900, color: "#fff", cursor: "pointer" },
};

export function Avatar({ pseudo, size = 40 }) {
  return <div style={{ ...st.avatar, width: size, height: size, fontSize: size * 0.4 }} aria-hidden="true">{(pseudo || "?").slice(0, 1).toUpperCase()}</div>;
}

/* Liste des conversations + amis sans conversation (pour en démarrer une). */
export function ChatThreads({ threads, friends, onOpen, cardStyle, titleStyle, unavailable }) {
  const byId = useMemo(() => Object.fromEntries(threads.map((t) => [t.other_id, t])), [threads]);
  const withThread = threads.filter((t) => friends.some((f) => f.user_id === t.other_id) || t.unread > 0);
  const without = friends.filter((f) => !byId[f.user_id]);
  if (unavailable) return (
    <section style={cardStyle}>
      <div style={titleStyle}>💬 Messages</div>
      <div style={{ fontSize: 13.5, opacity: 0.7, marginTop: 6, lineHeight: 1.5 }}>Le chat n'est pas encore activé sur le serveur (script <b>supabase/chat.sql</b> à lancer dans Supabase).</div>
    </section>
  );
  return (
    <>
      <section style={cardStyle}>
        <div style={titleStyle}>💬 Messages</div>
        {withThread.length === 0 ? (
          <div style={{ fontSize: 13.5, opacity: 0.65, marginTop: 6 }}>{friends.length ? "Aucune conversation pour l'instant. Écris à un ami ci-dessous 👇" : "Ajoute des amis pour pouvoir discuter avec eux."}</div>
        ) : (
          <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
            {withThread.map((t) => {
              const f = friends.find((x) => x.user_id === t.other_id) || { user_id: t.other_id, pseudo: t.pseudo, notFriend: true };
              return (
                <button key={t.other_id} style={st.row} onClick={() => onOpen(f)}>
                  <Avatar pseudo={f.pseudo || t.pseudo} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <span style={{ fontWeight: t.unread ? 900 : 700, fontSize: 14.5 }}>@{f.pseudo || t.pseudo}</span>
                      {t.last_at && <span style={{ fontSize: 11.5, opacity: 0.55, flexShrink: 0 }}>{fmtAgo(t.last_at)}</span>}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ flex: 1, minWidth: 0, fontSize: 13, opacity: t.unread ? 0.95 : 0.6, fontWeight: t.unread ? 700 : 400,
                                     overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.last_from_me ? "Toi : " : ""}{t.last_body}</span>
                      {t.unread > 0 && <span style={st.dot} aria-label={`${t.unread} non lu${t.unread > 1 ? "s" : ""}`}>{t.unread > 99 ? "99+" : t.unread}</span>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
      {without.length > 0 && (
        <section style={cardStyle}>
          <div style={titleStyle}>Écrire à un ami</div>
          <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
            {without.map((f) => (
              <button key={f.user_id} style={st.row} onClick={() => onOpen(f)}>
                <Avatar pseudo={f.pseudo} size={34} />
                <span style={{ flex: 1, fontWeight: 700 }}>@{f.pseudo}</span>
                <span style={{ fontSize: 12.5, fontWeight: 800, color: ACCENT }}>💬 Écrire</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

/* Conversation plein écran. */
export function ChatSheet({ api, friend, isFriend, onClose, onChanged, flash, incoming }) {
  const [msgs, setMsgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState("");
  const listRef = useRef(null);
  const stick = useRef(true); // rester collé en bas quand un message arrive
  const other = friend.user_id;

  const scrollDown = () => requestAnimationFrame(() => { const el = listRef.current; if (el) el.scrollTop = el.scrollHeight; });
  const merge = (list) => setMsgs((prev) => {
    const m = new Map(prev.map((x) => [x.id, x]));
    list.map(cleanMessage).filter(Boolean).forEach((x) => m.set(x.id, x));
    return [...m.values()].sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.id - b.id));
  });
  const refresh = async () => {
    try {
      const list = await api.messages(other);
      merge(list); setErr("");
      if (list.some((m) => m.sender === other && !m.read_at)) { await api.markRead(other); onChanged && onChanged(); }
    } catch (e) { setErr(e?.message || "Connexion impossible"); }
  };
  // 1er chargement + actualisation régulière (secours si le temps réel n'est pas disponible)
  useEffect(() => {
    let alive = true;
    (async () => {
      try { const list = await api.messages(other); if (!alive) return; merge(list); setHasMore(list.length >= 50); }
      catch (e) { if (alive) setErr(e?.message || "Connexion impossible"); }
      if (alive) { setLoading(false); scrollDown(); }
      try { await api.markRead(other); onChanged && onChanged(); } catch {}
    })();
    const t = setInterval(() => document.visibilityState === "visible" && refresh(), 5000);
    return () => { alive = false; clearInterval(t); };
  }, [other]);
  // Message reçu en temps réel (transmis par FriendsHub)
  useEffect(() => {
    if (!incoming || incoming.sender !== other) return;
    merge([incoming]); api.markRead(other).then(() => onChanged && onChanged()).catch(() => {});
  }, [incoming]);
  useEffect(() => { if (stick.current) scrollDown(); }, [msgs.length]);

  const loadOlder = async () => {
    const first = msgs[0]; if (!first) return;
    const el = listRef.current; const h = el ? el.scrollHeight : 0;
    try { const list = await api.messages(other, first.created_at); merge(list); setHasMore(list.length >= 50);
      requestAnimationFrame(() => { if (el) el.scrollTop = el.scrollHeight - h; }); } catch {}
  };
  const send = async () => {
    const body = text.trim(); if (!body || sending) return;
    if (body.length > CHAT_MAX) return setErr(`${CHAT_MAX} caractères maximum.`);
    setSending(true); setErr("");
    try { const m = await api.send(other, body); setText(""); stick.current = true; merge([m]); onChanged && onChanged(); }
    catch (e) { setErr(e?.message || "Message non envoyé"); }
    setSending(false);
  };
  const remove = async (m) => {
    if (!confirm("Supprimer ce message pour tout le monde ?")) return;
    try { await api.removeMessage(m.id); setMsgs((p) => p.filter((x) => x.id !== m.id)); onChanged && onChanged(); }
    catch (e) { flash && flash(e?.message || "Suppression impossible"); }
  };

  let lastDay = "";
  const canSend = isFriend && text.trim().length > 0 && !sending;
  return (
    <div style={st.page} role="dialog" aria-label={`Conversation avec @${friend.pseudo}`}>
      <div style={st.head}>
        <button style={st.back} onClick={onClose} aria-label="Retour">‹</button>
        <Avatar pseudo={friend.pseudo} size={36} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 16 }}>@{friend.pseudo}</div>
          {!isFriend && <div style={{ fontSize: 11.5, opacity: 0.6 }}>Vous n'êtes plus amis</div>}
        </div>
      </div>

      <div ref={listRef} style={st.list}
        onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}>
        {hasMore && <button onClick={loadOlder} style={{ alignSelf: "center", border: "none", background: "transparent", color: ACCENT, fontWeight: 700, cursor: "pointer", padding: 8 }}>Messages plus anciens</button>}
        {loading && <div style={{ alignSelf: "center", opacity: 0.5, marginTop: 30 }}>Chargement…</div>}
        {!loading && msgs.length === 0 && (
          <div style={{ alignSelf: "center", textAlign: "center", opacity: 0.6, marginTop: 40, fontSize: 14, lineHeight: 1.5 }}>
            <div style={{ fontSize: 34 }}>👋</div>Dis bonjour à @{friend.pseudo} !
          </div>
        )}
        {msgs.map((m) => {
          const mine = m.sender !== other;
          const day = fmtDay(m.created_at); const showDay = day !== lastDay; lastDay = day;
          return (
            <React.Fragment key={m.id}>
              {showDay && <div style={st.day}>{day}</div>}
              <div style={{ display: "flex", flexDirection: "column", alignItems: mine ? "flex-end" : "flex-start" }}>
                <div style={{ ...st.bubble, ...(mine ? { background: ACCENT, color: "#fff", borderBottomRightRadius: 6 } : { background: "var(--card,#fff)", borderBottomLeftRadius: 6, boxShadow: "0 1px 2px rgba(0,0,0,.06)" }) }}
                  onContextMenu={mine ? (e) => { e.preventDefault(); remove(m); } : undefined}
                  onDoubleClick={mine ? () => remove(m) : undefined} title={mine ? "Double-clic ou appui long : supprimer" : undefined}>
                  {m.body}
                </div>
                <div style={{ fontSize: 10.5, opacity: 0.5, margin: "2px 6px 4px" }}>{fmtTime(m.created_at)}{mine && m.read_at ? " · Lu" : ""}</div>
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {err && <div style={{ padding: "6px 14px", fontSize: 12.5, color: "#dc2626", fontWeight: 600, background: "var(--card,#fff)" }}>⚠️ {err}</div>}
      <div style={st.foot}>
        <textarea style={st.input} rows={1} value={text} maxLength={CHAT_MAX} disabled={!isFriend}
          placeholder={isFriend ? "Écris un message…" : "Tu ne peux plus écrire à ce compte"} aria-label="Message"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
        <button style={{ ...st.send, background: canSend ? ACCENT : "color-mix(in srgb, var(--muted-2,#8a92a0) 40%, transparent)" }}
          disabled={!canSend} onClick={send} aria-label="Envoyer">➤</button>
      </div>
      {text.length > CHAT_MAX - 100 && <div style={{ textAlign: "right", fontSize: 11, opacity: 0.6, padding: "0 14px 6px", background: "var(--card,#fff)" }}>{text.length}/{CHAT_MAX}</div>}
    </div>
  );
}
