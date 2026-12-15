// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { ChatThreads, ChatSheet, cleanThread, cleanMessage } from "./Chat.jsx";
import { METRICS, challengeScore, chatMissing, cleanPseudo, cleanPublicStats, dayKey, loadFriendAvatars, socialApi, socialErr } from "./api.js";
import { useState, useEffect, useRef, useMemo } from "react";
import { Seg } from "../components/Nav.jsx";
import { EXERCISES, EX_BY_KEY, MUSCLES } from "../data/exercises.jsx";
import { fmt1RM, rankProgress } from "../lib/helpers.jsx";
import { fmtKg } from "../lib/training.jsx";
import { RankBadge } from "../ranks/RankBadge.jsx";
import { S } from "../styles.js";

export function FriendsHub({ account, profile, setProfile, myStats, flash, goTo, sub, setSub, onCounts }) {
  const [api, setApi] = useState(null);
  const [state, setState] = useState({ loading: true, me: null, rows: [], challenges: [], error: null });
  const [compare, setCompare] = useState(null);   // ligne d'ami à comparer
  const [chOpen, setChOpen] = useState(null);     // défi ouvert
  const [creating, setCreating] = useState(false);
  // Chat
  const [threads, setThreads] = useState([]);
  const [chatOff, setChatOff] = useState(false);   // supabase/chat.sql pas encore lancé
  const [chatWith, setChatWith] = useState(null);  // ami dont la conversation est ouverte
  const [lastMsg, setLastMsg] = useState(null);    // dernier message reçu en temps réel
  const [baseCount, setBaseCount] = useState(0);   // demandes + invitations (hors messages)
  const chatWithRef = useRef(null); chatWithRef.current = chatWith;
  const loadThreads = async (a = api) => {
    if (!a?.threads) return;
    try { const t = await a.threads(); setThreads((Array.isArray(t) ? t : []).map(cleanThread)); setChatOff(false); }
    catch (e) { if (chatMissing(e)) setChatOff(true); }
  };
  const unreadTotal = threads.reduce((n, t) => n + t.unread, 0);
  useEffect(() => { onCounts && onCounts(baseCount + unreadTotal); }, [baseCount, unreadTotal]);
  useEffect(() => {
    if (!api?.subscribe) return;
    const stop = api.subscribe((raw) => {
      const m = cleanMessage(raw); if (!m) return;
      setLastMsg(m); loadThreads();
      if (chatWithRef.current?.user_id !== m.sender) {
        const who = state.rows.find((r) => r.other_id === m.sender)?.pseudo;
        flash(`💬 ${who ? "@" + who + " : " : ""}${m.body ? m.body.slice(0, 60) : m.has_image ? "📷 Photo" : ""}`);
      }
    });
    return stop;
  }, [api, state.rows.length]);
  const load = async (a = api) => {
    if (!a) return;
    try {
      const [me, rawRows, rawChallenges, avatars] = await Promise.all([a.myProfile(), a.overview(), a.challenges(), loadFriendAvatars(a)]);
      // Données venant d'autres comptes : on ne garde que des types attendus.
      const rows = (Array.isArray(rawRows) ? rawRows : []).map((r) => ({ ...r, pseudo: String(r?.pseudo ?? "").slice(0, 30), stats: cleanPublicStats(r?.stats),
        avatar: r?.status === "accepted" ? avatars[String(r?.other_id || "")] || null : null }));
      const challenges = (Array.isArray(rawChallenges) ? rawChallenges : []).map((c) => ({ ...c, title: c?.title == null ? c?.title : String(c.title).slice(0, 80),
        people: (Array.isArray(c?.people) ? c.people : []).map((p) => ({ ...p, pseudo: String(p?.pseudo ?? "").slice(0, 30), stats: cleanPublicStats(p?.stats) })) }));
      setState({ loading: false, me, rows, challenges, error: null });
      if (me && (profile.publicPseudo !== me.pseudo || (profile.shareStats === true) !== (me.share === true))) setProfile((p) => ({ ...p, publicPseudo: me.pseudo, shareStats: me.share }));
      setBaseCount(rows.filter((r) => r.status === "pending" && r.incoming).length + challenges.filter((c) => c.people.some((p) => p.user_id === a.uid && p.status === "invited")).length);
      loadThreads(a);
    } catch (e) { setState((s) => ({ ...s, loading: false, error: socialErr(e) })); }
  };
  useEffect(() => { if (!account) return; socialApi().then((a) => { setApi(a); if (a) load(a); else setState((s) => ({ ...s, loading: false })); }); }, [account?.id]);

  if (!account) return (
    <section style={{ ...S.card, textAlign: "center", display: "grid", gap: 10, padding: 22 }}>
      <div style={{ fontSize: 40 }}>👥</div>
      <div style={{ fontWeight: 800, fontSize: 17 }}>Entraîne-toi avec tes amis</div>
      <div style={{ fontSize: 13.5, opacity: 0.7, lineHeight: 1.5 }}>Compare tes rangs, grimpe dans le classement et lance des défis. Il faut un compte (gratuit).</div>
      <button style={{ ...S.btnPrimary, padding: 14 }} onClick={() => goTo("profil", "parametres")}>Créer un compte / Se connecter</button>
    </section>
  );
  if (state.loading) return <div style={{ ...S.card, textAlign: "center", opacity: 0.6 }}>Chargement…</div>;
  if (state.error && !state.me) return <div style={{ ...S.card, ...S.anomBox }}>⚠️ {state.error}<button style={{ ...S.btnGhost, display: "block", marginTop: 10 }} onClick={() => { setState((s) => ({ ...s, loading: true })); load(); }}>Réessayer</button></div>;
  if (!state.me) return <PseudoSetup api={api} profile={profile} setProfile={setProfile} myStats={myStats} flash={flash} onDone={() => load()} />;

  const me = { user_id: api.uid, pseudo: state.me.pseudo, stats: myStats, isMe: true };
  const friends = state.rows.filter((r) => r.status === "accepted").map((r) => ({ ...r, user_id: r.other_id }));
  const incoming = state.rows.filter((r) => r.status === "pending" && r.incoming);
  const outgoing = state.rows.filter((r) => r.status === "pending" && !r.incoming);
  const act = async (fn, okMsg) => { try { await fn(); okMsg && flash(okMsg); await load(); } catch (e) { flash(socialErr(e)); } };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
      <Seg items={[["amis", `Amis${incoming.length ? ` (${incoming.length})` : ""}`], ["messages", `💬 Messages${unreadTotal ? ` (${unreadTotal})` : ""}`], ["classement", "Classement"], ["defis", "Défis"]]} value={sub} onChange={setSub} />
      {sub === "messages" && <ChatThreads threads={threads} friends={friends} onOpen={setChatWith} unavailable={chatOff} cardStyle={S.card} titleStyle={S.cardTitle} />}
      {chatWith && <ChatSheet api={api} friend={chatWith} isFriend={friends.some((f) => f.user_id === chatWith.user_id)} incoming={lastMsg} flash={flash}
        onChanged={() => loadThreads()} onClose={() => { setChatWith(null); loadThreads(); }} />}
      {sub === "amis" && <FriendsList onMessage={chatOff ? null : setChatWith} unreadBy={Object.fromEntries(threads.map((t) => [t.other_id, t.unread]))} api={api} me={state.me} profile={profile} setProfile={setProfile} friends={friends} incoming={incoming} outgoing={outgoing} rows={state.rows} act={act} onCompare={setCompare} flash={flash} reload={load} myStats={myStats} />}
      {sub === "classement" && <Leaderboard me={me} friends={friends} onCompare={setCompare} goAmis={() => setSub("amis")} />}
      {sub === "defis" && <Challenges api={api} challenges={state.challenges} friends={friends} me={me} act={act} onOpen={setChOpen} onCreate={() => setCreating(true)} />}
      {compare && <CompareSheet me={me} friend={compare} onMessage={chatOff ? null : (f) => { setCompare(null); setChatWith(f); }} onClose={() => setCompare(null)} onRemove={() => { if (confirm(`Retirer ${compare.pseudo} de tes amis ?`)) { act(() => api.remove(compare.friendship_id), "Ami retiré"); setCompare(null); } }} />}
      {chOpen && <ChallengeSheet ch={state.challenges.find((c) => c.id === chOpen)} me={me} api={api} act={act} onClose={() => setChOpen(null)} />}
      {creating && <ChallengeCreate friends={friends} onClose={() => setCreating(false)} onCreate={(c, inv) => act(async () => { await api.createChallenge(c, inv); setCreating(false); }, "Défi lancé 🔥")} />}
    </div>
  );
}

function PseudoSetup({ api, profile, setProfile, myStats, flash, onDone }) {
  const [pseudo, setPseudo] = useState(() => cleanPseudo(profile.publicPseudo || profile.pseudo));
  const [share, setShare] = useState(profile.shareStats === true); // désactivé par défaut (RGPD)
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const save = async () => {
    const p = cleanPseudo(pseudo); setPseudo(p);
    if (p.length < 3) return setErr("Au moins 3 caractères (lettres, chiffres, _ . -).");
    setBusy(true); setErr("");
    try { await api.saveProfile({ pseudo: p, share, stats: myStats }); setProfile((pr) => ({ ...pr, publicPseudo: p, shareStats: share })); flash("Profil public créé ✓"); onDone(); }
    catch (e) { setErr(socialErr(e)); }
    setBusy(false);
  };
  return (
    <section style={{ ...S.card, display: "grid", gap: 12 }}>
      <div style={{ fontSize: 34, textAlign: "center" }}>👥</div>
      <div style={{ fontWeight: 800, fontSize: 17, textAlign: "center" }}>Choisis ton pseudo public</div>
      <div style={{ fontSize: 13, opacity: 0.7, lineHeight: 1.5, textAlign: "center" }}>C'est avec lui que tes amis te trouveront.</div>
      <input style={S.input} value={pseudo} maxLength={20} autoCapitalize="none" autoCorrect="off" onChange={(e) => setPseudo(cleanPseudo(e.target.value))} placeholder="ex. nave_92" />
      <ShareToggle share={share} setShare={setShare} />
      {err && <div style={{ color: "#dc2626", fontSize: 13, fontWeight: 600 }}>{err}</div>}
      <button style={{ ...S.btnPrimary, padding: 14, opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={save}>{busy ? "Un instant…" : "Valider"}</button>
    </section>
  );
}
function ShareToggle({ share, setShare }) {
  return (
    <button onClick={() => setShare(!share)} style={{ ...S.exoInner, display: "flex", alignItems: "center", gap: 10, textAlign: "left", cursor: "pointer", color: "inherit", width: "100%" }}>
      <span style={{ ...S.switch, ...(share ? S.switchOn : {}) }}><span style={{ ...S.switchKnob, ...(share ? S.switchKnobOn : {}) }} /></span>
      <span style={{ flex: 1, minWidth: 0, fontSize: 13, lineHeight: 1.4 }}><b>Partager mes stats avec mes amis</b><br /><span style={{ opacity: 0.65 }}>Rangs, records, niveau et totaux. Jamais ton historique détaillé, tes mesures ni tes photos.</span></span>
    </button>
  );
}

function FriendsList({ api, me, profile, setProfile, friends, incoming, outgoing, rows, act, onCompare, flash, reload, myStats, onMessage, unreadBy = {} }) {
  const [q, setQ] = useState(""); const [res, setRes] = useState([]); const [searching, setSearching] = useState(false);
  const [editMe, setEditMe] = useState(false);
  useEffect(() => {
    const c = cleanPseudo(q); if (c.length < 2) { setRes([]); return; }
    setSearching(true); const t = setTimeout(async () => { try { setRes(await api.search(c)); } catch { setRes([]); } setSearching(false); }, 300);
    return () => clearTimeout(t);
  }, [q]);
  const relation = (id) => rows.find((r) => r.other_id === id);
  return (
    <>
      <section style={{ ...S.card, padding: 14, display: "flex", alignItems: "center", gap: 10 }}>
        <RankBadge score={myStats.overall} size={40} clickable={false} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 15 }}>@{me.pseudo}</div>
          <div style={{ fontSize: 12, opacity: 0.6 }}>{me.share ? "Stats partagées avec tes amis" : "Stats masquées (pseudo seulement)"}</div>
        </div>
        <button style={S.iconBtn} onClick={() => setEditMe((v) => !v)} aria-label="Modifier mon profil public">✏️</button>
      </section>
      {editMe && <MeEditor api={api} me={me} myStats={myStats} setProfile={setProfile} flash={flash} onDone={() => { setEditMe(false); reload(); }} />}

      <section style={S.card}>
        <div style={S.cardTitle}>Ajouter un ami</div>
        <input style={{ ...S.input, marginTop: 8 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 Pseudo (2 lettres min.)" autoCapitalize="none" autoCorrect="off" />
        {cleanPseudo(q).length >= 2 && (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6, marginTop: 8 }}>
            {searching ? <div style={{ fontSize: 13, opacity: 0.5 }}>Recherche…</div> : res.length === 0 ? <div style={{ fontSize: 13, opacity: 0.55 }}>Aucun pseudo trouvé.</div> :
              res.map((p) => { const rel = relation(p.id); return (
                <div key={p.id} style={{ ...S.exoInner, display: "flex", alignItems: "center", gap: 10, padding: "8px 10px" }}>
                  <span style={{ flex: 1, minWidth: 0, fontWeight: 700 }}>@{p.pseudo}</span>
                  {!rel ? <button style={{ ...S.btnPrimary, padding: "8px 14px" }} onClick={() => act(() => api.request(p.id), `Demande envoyée à @${p.pseudo}`)}>Ajouter</button>
                    : <span style={{ fontSize: 12.5, opacity: 0.6, fontWeight: 700 }}>{rel.status === "accepted" ? "Ami ✓" : rel.incoming ? "T'a invité" : "Demande envoyée"}</span>}
                </div>); })}
          </div>
        )}
      </section>

      {incoming.length > 0 && (
        <section style={{ ...S.card, ...S.alertCard }}>
          <div style={S.cardTitle}>Demandes reçues ({incoming.length})</div>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6, marginTop: 8 }}>
            {incoming.map((r) => (
              <div key={r.friendship_id} style={{ ...S.exoInner, display: "flex", alignItems: "center", gap: 8, padding: "8px 10px" }}>
                <span style={{ flex: 1, minWidth: 0, fontWeight: 700 }}>@{r.pseudo}</span>
                <button style={{ ...S.btnPrimary, padding: "8px 12px" }} onClick={() => act(() => api.accept(r.friendship_id), `@${r.pseudo} est ton ami 🎉`)}>Accepter</button>
                <button style={{ ...S.btnGhost, padding: "8px 10px" }} onClick={() => act(() => api.remove(r.friendship_id))}>Refuser</button>
              </div>))}
          </div>
        </section>
      )}

      <section style={S.card}>
        <div style={S.cardTitle}>Mes amis ({friends.length})</div>
        {friends.length === 0 ? <div style={{ fontSize: 13, opacity: 0.6, marginTop: 6 }}>Cherche le pseudo d'un ami ci-dessus pour l'ajouter.</div> : (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6, marginTop: 8 }}>
            {friends.map((f) => (
              <div key={f.friendship_id} style={{ display: "flex", gap: 6, alignItems: "stretch" }}>
                <button style={{ ...S.bestRow, flex: 1, minWidth: 0 }} onClick={() => onCompare(f)}>
                  <RankBadge score={f.stats?.overall || 0} size={34} locked={!f.stats} clickable={false} />
                  <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>@{f.pseudo}</div>
                    <div style={{ fontSize: 11.5, opacity: 0.6 }}>{f.stats ? `${rankProgress(f.stats.overall).label} · niv. ${f.stats.level}` : "Stats privées"}</div>
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "var(--accent,#e0245e)" }}>Comparer ›</span>
                </button>
                {onMessage && (
                  <button style={{ ...S.bestRow, width: 52, justifyContent: "center", position: "relative", fontSize: 18, padding: 0 }} onClick={() => onMessage(f)} aria-label={`Écrire à @${f.pseudo}`}>
                    💬{unreadBy[f.user_id] > 0 && <span style={{ position: "absolute", top: 4, right: 4, minWidth: 16, height: 16, borderRadius: 8, background: "var(--accent,#e0245e)", color: "#fff", fontSize: 10, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 4px" }}>{unreadBy[f.user_id]}</span>}
                  </button>
                )}
              </div>))}
          </div>
        )}
        {outgoing.length > 0 && <div style={{ marginTop: 10, fontSize: 12.5, opacity: 0.7 }}>En attente : {outgoing.map((r, i) => <span key={r.friendship_id}>{i ? ", " : ""}@{r.pseudo} <button style={{ ...S.inlineLink, paddingLeft: 2 }} onClick={() => act(() => api.remove(r.friendship_id))}>annuler</button></span>)}</div>}
      </section>
    </>
  );
}
function MeEditor({ api, me, myStats, setProfile, flash, onDone }) {
  const [pseudo, setPseudo] = useState(me.pseudo); const [share, setShare] = useState(me.share === true); const [err, setErr] = useState("");
  return (
    <section style={{ ...S.card, display: "grid", gap: 10 }}>
      <label><span style={S.obLabel}>Pseudo public</span><input style={S.input} value={pseudo} maxLength={20} autoCapitalize="none" onChange={(e) => setPseudo(cleanPseudo(e.target.value))} /></label>
      <ShareToggle share={share} setShare={setShare} />
      {err && <div style={{ color: "#dc2626", fontSize: 13, fontWeight: 600 }}>{err}</div>}
      <button style={S.btnPrimary} onClick={async () => { if (pseudo.length < 3) return setErr("Au moins 3 caractères."); try { await api.saveProfile({ pseudo, share, stats: myStats }); setProfile((p) => ({ ...p, publicPseudo: pseudo, shareStats: share })); flash("Profil public mis à jour ✓"); onDone(); } catch (e) { setErr(socialErr(e)); } }}>Enregistrer</button>
    </section>
  );
}

/* Comparaison côte à côte */
function CompareSheet({ me, friend, onClose, onRemove, onMessage }) {
  const [more, setMore] = useState(false);
  const a = me.stats, b = friend.stats;
  const common = b ? Object.keys(a.ex || {}).filter((k) => b.ex?.[k] && EX_BY_KEY[k]).map((k) => ({ k, a: a.ex[k], b: b.ex[k] })).sort((x, y) => Math.max(y.a.s, y.b.s) - Math.max(x.a.s, x.b.s)) : [];
  let wins = 0, losses = 0;
  MUSCLES.forEach((m) => { const x = a.mus?.[m.key] || 0, y = b?.mus?.[m.key] || 0; if (x || y) { if (x > y) wins++; else if (y > x) losses++; } });
  const recordTxt = (ex, r) => ex.isTime ? `${r.t || Math.round(r.b)} s` : r.w != null ? `${ex.bw ? (r.w ? `PDC+${fmtKg(r.w)}` : "PDC") : `${fmtKg(r.w)} kg`} × ${r.r}` : fmt1RM(ex, r.b);
  return (
    <div style={S.overlay} onClick={onClose}>
      <div style={S.sheet} onClick={(e) => e.stopPropagation()}>
        <div style={S.sheetHandle} />
        <div style={{ display: "flex", alignItems: "center", marginBottom: 12 }}>
          <div style={{ flex: 1, fontWeight: 900, fontSize: 18 }}>Toi vs @{friend.pseudo}</div>
          <button style={S.closeBtn} onClick={onClose} aria-label="Fermer">✕</button>
        </div>
        {!b ? <div style={{ ...S.exoInner, fontSize: 13.5 }}>@{friend.pseudo} ne partage pas ses stats.</div> : <>
          <div style={S.vsHead}>
            {[["Toi", a], [`@${friend.pseudo}`, b]].map(([n, s], i) => (
              <div key={i} style={{ textAlign: "center", flex: 1, minWidth: 0 }}>
                <RankBadge score={s.overall} size={56} clickable={false} />
                <div style={{ fontWeight: 800, fontSize: 13.5, marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n}</div>
                <div style={{ fontSize: 12, color: rankProgress(s.overall).tier.glow, fontWeight: 800 }}>{rankProgress(s.overall).label}</div>
                <div style={{ fontSize: 11.5, opacity: 0.6 }}>Niveau {s.level}</div>
              </div>))}
          </div>
          <div style={{ textAlign: "center", fontWeight: 800, margin: "4px 0 12px", fontSize: 14 }}>
            {wins === losses ? `Égalité ${wins}–${losses} sur les muscles` : wins > losses ? `Tu mènes ${wins}–${losses} sur les muscles 💪` : `@${friend.pseudo} mène ${losses}–${wins} sur les muscles`}
          </div>
          <div style={S.miniLabel}>Rangs par muscle</div>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 5, marginTop: 6 }}>
            {MUSCLES.map((m) => { const x = a.mus?.[m.key] || 0, y = b.mus?.[m.key] || 0; if (!x && !y) return null; return (
              <div key={m.key} style={S.vsRow}>
                <span style={{ ...S.vsCell, ...(x > y ? S.vsWin : {}) }}><RankBadge score={x} size={22} locked={!x} clickable={false} />{x ? rankProgress(x).label : "—"}</span>
                <span style={{ fontSize: 11.5, fontWeight: 700, opacity: 0.7, textAlign: "center" }}>{m.label}</span>
                <span style={{ ...S.vsCell, justifyContent: "flex-end", ...(y > x ? S.vsWin : {}) }}>{y ? rankProgress(y).label : "—"}<RankBadge score={y} size={22} locked={!y} clickable={false} /></span>
              </div>); })}
          </div>
          <div style={{ ...S.miniLabel, marginTop: 14 }}>Exos en commun ({common.length})</div>
          <div style={{ fontSize: 11.5, opacity: 0.6, marginTop: 2 }}>En vert : le meilleur rang, c'est-à-dire la force rapportée au poids de corps de chacun.</div>
          {common.length === 0 ? <div style={{ fontSize: 13, opacity: 0.6, marginTop: 6 }}>Aucun exo en commun pour l'instant.</div> : (
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 5, marginTop: 6 }}>
              {(more ? common : common.slice(0, 5)).map(({ k, a: x, b: y }) => { const ex = EX_BY_KEY[k]; return (
                <div key={k} style={{ ...S.exoInner, padding: "8px 10px" }}>
                  <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>{ex.name}</div>
                  <div style={S.vsRow}>
                    <span style={{ ...S.vsCell, flexDirection: "column", alignItems: "flex-start", gap: 0, ...(x.s > y.s ? S.vsWin : {}) }}>{recordTxt(ex, x)}<small style={{ fontSize: 10.5, fontWeight: 600, opacity: 0.75 }}>{rankProgress(x.s).label}</small></span>
                    <span style={{ fontSize: 11, opacity: 0.45, textAlign: "center" }}>vs</span>
                    <span style={{ ...S.vsCell, flexDirection: "column", alignItems: "flex-end", gap: 0, ...(y.s > x.s ? S.vsWin : {}) }}>{recordTxt(ex, y)}<small style={{ fontSize: 10.5, fontWeight: 600, opacity: 0.75 }}>{rankProgress(y.s).label}</small></span>
                  </div>
                </div>); })}
              {common.length > 5 && <button style={{ ...S.btnGhost, width: "100%" }} onClick={() => setMore((v) => !v)}>{more ? "Réduire" : `Voir plus (${common.length - 5})`}</button>}
            </div>
          )}
        </>}
        {onMessage && <button style={{ ...S.btnPrimary, width: "100%", marginTop: 16, padding: 13 }} onClick={() => onMessage(friend)}>💬 Envoyer un message</button>}
        <button style={{ ...S.linkBtn, width: "100%", marginTop: 16, color: "#ef4444" }} onClick={onRemove}>Retirer @{friend.pseudo} de mes amis</button>
      </div>
    </div>
  );
}

/* Classement entre amis : général, par muscle ou par exo */
function Leaderboard({ me, friends, onCompare, goAmis }) {
  const [mode, setMode] = useState("general"); const [muscle, setMuscle] = useState("pecs"); const [exKey, setExKey] = useState("");
  const people = [me, ...friends.filter((f) => f.stats)];
  const exOptions = useMemo(() => { const c = {}; people.forEach((p) => Object.keys(p.stats?.ex || {}).forEach((k) => { if (EX_BY_KEY[k] && !EX_BY_KEY[k].custom) c[k] = (c[k] || 0) + 1; })); return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k]) => k); }, [friends, me]);
  const ek = exKey || exOptions[0] || "";
  const val = (p) => mode === "general" ? p.stats?.overall || 0 : mode === "muscle" ? p.stats?.mus?.[muscle] || 0 : p.stats?.ex?.[ek]?.s || 0;
  const ranked = people.map((p) => ({ p, v: val(p) })).sort((a, b) => b.v - a.v);
  if (!friends.length) return <section style={{ ...S.card, textAlign: "center" }}><div style={{ fontSize: 13.5, opacity: 0.7 }}>Ajoute des amis pour voir le classement.</div><button style={{ ...S.btnPrimary, marginTop: 10 }} onClick={goAmis}>Ajouter un ami</button></section>;
  return (
    <section style={{ ...S.card, display: "grid", gap: 10 }}>
      <Seg items={[["general", "Général"], ["muscle", "Muscle"], ["exo", "Exo"]]} value={mode} onChange={setMode} />
      {mode === "muscle" && <div className="apx-chips" style={S.chipScroll}>{MUSCLES.map((m) => <button key={m.key} onClick={() => setMuscle(m.key)} style={{ ...S.chipBtn, ...(muscle === m.key ? S.chipBtnOn : {}) }}>{m.label}</button>)}</div>}
      {mode === "exo" && (exOptions.length ? <select style={S.input} value={ek} onChange={(e) => setExKey(e.target.value)}>{exOptions.map((k) => <option key={k} value={k}>{EX_BY_KEY[k].name}</option>)}</select> : <div style={{ fontSize: 13, opacity: 0.6 }}>Pas encore d'exos renseignés.</div>)}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6 }}>
        {ranked.map(({ p, v }, i) => { const rec = mode === "exo" ? p.stats?.ex?.[ek] : null; const ex = EX_BY_KEY[ek]; return (
          <button key={p.user_id} onClick={() => !p.isMe && onCompare(p)} style={{ ...S.bestRow, ...(p.isMe ? S.meRow : {}), cursor: p.isMe ? "default" : "pointer" }}>
            <span style={{ width: 26, textAlign: "center", fontWeight: 900, fontSize: i < 3 ? 18 : 14, opacity: i < 3 ? 1 : 0.6 }}>{v ? (["🥇", "🥈", "🥉"][i] || i + 1) : "–"}</span>
            <RankBadge score={v} size={32} locked={!v} clickable={false} />
            <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
              <div style={{ fontWeight: 700, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.isMe ? "Toi" : `@${p.pseudo}`}</div>
              <div style={{ fontSize: 11.5, opacity: 0.65 }}>{v ? rankProgress(v).label : "Pas encore classé"}{rec && ex ? ` · ${ex.isTime ? `${rec.t || Math.round(rec.b)} s` : rec.w != null ? `${fmtKg(rec.w)} kg × ${rec.r}` : fmt1RM(ex, rec.b)}` : ""}</div>
            </div>
          </button>); })}
      </div>
    </section>
  );
}

/* Défis */
function chState(ch) { const today = dayKey(Date.now()); return today < ch.start_at ? "soon" : today > ch.end_at ? "done" : "live"; }
function Challenges({ api, challenges, friends, me, act, onOpen, onCreate }) {
  const mine = (c) => c.people.find((p) => p.user_id === api.uid);
  const invites = challenges.filter((c) => mine(c)?.status === "invited");
  const live = challenges.filter((c) => mine(c)?.status === "joined" && chState(c) !== "done");
  const done = challenges.filter((c) => mine(c)?.status === "joined" && chState(c) === "done");
  const Row = ({ c }) => {
    const ranking = c.people.filter((p) => p.status === "joined").map((p) => ({ p, v: challengeScore(c, p.user_id === api.uid ? me.stats : p.stats) || 0 })).sort((a, b) => b.v - a.v);
    const pos = ranking.findIndex((r) => r.p.user_id === api.uid) + 1; const st = chState(c);
    const left = Math.ceil((new Date(c.end_at + "T23:59:59") - Date.now()) / 864e5);
    return (
      <button style={{ ...S.bestRow, alignItems: "flex-start" }} onClick={() => onOpen(c.id)}>
        <span style={{ fontSize: 22 }}>{METRICS[c.metric].icon}</span>
        <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>{c.title}</div>
          <div style={{ fontSize: 11.5, opacity: 0.65 }}>{st === "done" ? `Terminé · ${ranking[0]?.v ? (ranking[0].p.user_id === api.uid ? "tu as gagné 🏆" : `gagné par @${ranking[0].p.pseudo}`) : "aucun résultat"}` : st === "soon" ? `Commence le ${new Date(c.start_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}` : `${left} j restant${left > 1 ? "s" : ""} · ${ranking.length} participant${ranking.length > 1 ? "s" : ""}`}</div>
        </div>
        {pos > 0 && st !== "soon" && <span style={{ fontWeight: 900, fontSize: 15 }}>{["🥇", "🥈", "🥉"][pos - 1] || `${pos}e`}</span>}
      </button>);
  };
  return (
    <>
      <button style={{ ...S.btnPrimary, padding: 14, fontSize: 15 }} onClick={onCreate} disabled={!friends.length}>＋ Nouveau défi</button>
      {!friends.length && <div style={{ fontSize: 12.5, opacity: 0.6, textAlign: "center", marginTop: -4 }}>Ajoute d'abord un ami pour lancer un défi.</div>}
      {invites.length > 0 && (
        <section style={{ ...S.card, ...S.alertCard }}>
          <div style={S.cardTitle}>Invitations ({invites.length})</div>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6, marginTop: 8 }}>
            {invites.map((c) => { const owner = c.people.find((p) => p.user_id === c.owner); return (
              <div key={c.id} style={{ ...S.exoInner, padding: 10 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{METRICS[c.metric].icon} {c.title}</div>
                <div style={{ fontSize: 12, opacity: 0.65, margin: "2px 0 8px" }}>De @{owner?.pseudo || "?"} · du {new Date(c.start_at).toLocaleDateString("fr-FR")} au {new Date(c.end_at).toLocaleDateString("fr-FR")}</div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button style={{ ...S.btnPrimary, flex: 1 }} onClick={() => act(() => api.join(c.id), "Défi rejoint 🔥")}>Rejoindre</button>
                  <button style={S.btnGhost} onClick={() => act(() => api.leave(c.id))}>Refuser</button>
                </div>
              </div>); })}
          </div>
        </section>
      )}
      <section style={S.card}>
        <div style={S.cardTitle}>En cours ({live.length})</div>
        {live.length === 0 ? <div style={{ fontSize: 13, opacity: 0.6, marginTop: 6 }}>Aucun défi en cours.</div> : <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6, marginTop: 8 }}>{live.map((c) => <Row key={c.id} c={c} />)}</div>}
      </section>
      {done.length > 0 && <section style={S.card}><div style={S.cardTitle}>Terminés</div><div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6, marginTop: 8 }}>{done.slice(0, 10).map((c) => <Row key={c.id} c={c} />)}</div></section>}
    </>
  );
}
function ChallengeSheet({ ch, me, api, act, onClose }) {
  if (!ch) return null;
  const st = chState(ch);
  const ranking = ch.people.map((p) => ({ p, v: challengeScore(ch, p.user_id === api.uid ? me.stats : p.stats) })).sort((a, b) => (b.v || 0) - (a.v || 0));
  const max = Math.max(1, ...ranking.map((r) => r.v || 0));
  const fmtD = (d) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
  return (
    <div style={S.overlay} onClick={onClose}>
      <div style={S.sheet} onClick={(e) => e.stopPropagation()}>
        <div style={S.sheetHandle} />
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
          <span style={{ fontSize: 30 }}>{METRICS[ch.metric].icon}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 900, fontSize: 18, lineHeight: 1.2 }}>{ch.title}</div>
            <div style={{ fontSize: 12.5, opacity: 0.65, marginTop: 2 }}>{METRICS[ch.metric].label}{ch.metric === "e1rm" ? ` · ${EX_BY_KEY[ch.ex_key]?.name || ch.ex_key}` : ""} · du {fmtD(ch.start_at)} au {fmtD(ch.end_at)}</div>
          </div>
          <button style={S.closeBtn} onClick={onClose} aria-label="Fermer">✕</button>
        </div>
        <div style={{ ...S.suggBox, margin: "12px 0", textAlign: "center", fontWeight: 700 }}>
          {st === "done" ? (ranking[0]?.v ? `🏆 Victoire de ${ranking[0].p.user_id === api.uid ? "toi !" : "@" + ranking[0].p.pseudo}` : "Terminé — aucun résultat") : st === "soon" ? "Le défi n'a pas encore commencé" : `⏳ ${Math.ceil((new Date(ch.end_at + "T23:59:59") - Date.now()) / 864e5)} jour(s) restant(s)`}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8 }}>
          {ranking.map(({ p, v }, i) => (
            <div key={p.user_id} style={{ ...S.exoInner, ...(p.user_id === api.uid ? S.meRow : {}), padding: "10px 12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ width: 26, fontWeight: 900, fontSize: 16 }}>{p.status !== "joined" ? "…" : ["🥇", "🥈", "🥉"][i] || i + 1}</span>
                <span style={{ flex: 1, minWidth: 0, fontWeight: 700 }}>{p.user_id === api.uid ? "Toi" : `@${p.pseudo}`}{p.status !== "joined" && <span style={{ fontWeight: 500, opacity: 0.55 }}> · invité</span>}</span>
                <span style={{ fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{v == null ? "privé" : METRICS[ch.metric].fmt(v, ch)}</span>
              </div>
              {p.status === "joined" && v != null && <div style={S.track}><div style={{ ...S.trackFill, width: `${((v || 0) / max) * 100}%`, background: i === 0 ? "#e8b13a" : "var(--accent,#e0245e)" }} /></div>}
            </div>))}
        </div>
        <div style={{ fontSize: 11.5, opacity: 0.55, marginTop: 10 }}>Les scores se mettent à jour après chaque séance de chacun.</div>
        {ch.owner === api.uid
          ? <button style={{ ...S.linkBtn, width: "100%", marginTop: 12, color: "#ef4444" }} onClick={() => { if (confirm("Supprimer ce défi pour tout le monde ?")) { act(() => api.deleteChallenge(ch.id), "Défi supprimé"); onClose(); } }}>Supprimer le défi</button>
          : <button style={{ ...S.linkBtn, width: "100%", marginTop: 12, color: "#ef4444" }} onClick={() => { if (confirm("Quitter ce défi ?")) { act(() => api.leave(ch.id), "Tu as quitté le défi"); onClose(); } }}>Quitter le défi</button>}
      </div>
    </div>
  );
}
function ChallengeCreate({ friends, onClose, onCreate }) {
  const [metric, setMetric] = useState("volume"); const [exKey, setExKey] = useState("bench"); const [period, setPeriod] = useState("month");
  const [start, setStart] = useState(dayKey(Date.now())); const [end, setEnd] = useState(dayKey(Date.now() + 13 * 864e5));
  const [title, setTitle] = useState(""); const [inv, setInv] = useState(() => friends.filter((f) => f.stats !== undefined).slice(0, 1).map((f) => f.user_id));
  const now = new Date();
  const ranges = {
    week: [dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))), dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + 6)), "Cette semaine"],
    month: [dayKey(new Date(now.getFullYear(), now.getMonth(), 1)), dayKey(new Date(now.getFullYear(), now.getMonth() + 1, 0)), "Ce mois-ci"],
    d30: [dayKey(now), dayKey(+now + 29 * 864e5), "30 jours"],
    custom: [start, end, "Dates…"],
  };
  const [s0, e0] = ranges[period];
  const monthName = now.toLocaleDateString("fr-FR", { month: "long" });
  const autoTitle = metric === "e1rm" ? `Meilleur 1RM — ${EX_BY_KEY[exKey]?.name || ""}` : `${METRICS[metric].label.replace("Le plus de", "Le plus de")} ${period === "month" ? `en ${monthName}` : period === "week" ? "cette semaine" : ""}`.trim();
  const mainEx = useMemo(() => EXERCISES.filter((e) => !e.extra && !e.custom && !String(e.key).startsWith("fr_") && !e.isTime), []);
  const ok = inv.length > 0 && e0 >= s0;
  return (
    <div style={S.overlay} onClick={onClose}>
      <div style={S.sheet} onClick={(e) => e.stopPropagation()}>
        <div style={S.sheetHandle} />
        <div style={{ display: "flex", alignItems: "center", marginBottom: 12 }}><div style={{ flex: 1, fontWeight: 900, fontSize: 18 }}>Nouveau défi</div><button style={S.closeBtn} onClick={onClose} aria-label="Fermer">✕</button></div>
        <div style={S.miniLabel}>Type</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, margin: "6px 0 12px" }}>
          {Object.entries(METRICS).map(([k, m]) => <button key={k} onClick={() => setMetric(k)} style={{ ...S.metricBtn, ...(metric === k ? S.metricBtnOn : {}) }}><span style={{ fontSize: 20 }}>{m.icon}</span><span>{m.label}</span></button>)}
        </div>
        {metric === "e1rm" && <select style={{ ...S.input, marginBottom: 12 }} value={exKey} onChange={(e) => setExKey(e.target.value)}>{mainEx.map((e) => <option key={e.key} value={e.key}>{e.name}</option>)}</select>}
        <div style={S.miniLabel}>Période</div>
        <div className="apx-chips" style={{ ...S.chipScroll, margin: "6px 0 8px" }}>{Object.entries(ranges).map(([k, r]) => <button key={k} onClick={() => setPeriod(k)} style={{ ...S.chipBtn, ...(period === k ? S.chipBtnOn : {}) }}>{r[2]}</button>)}</div>
        {period === "custom" ? (
          <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            <label style={{ flex: 1, minWidth: 0 }}><span style={S.obLabel}>Début</span><input type="date" style={S.input} value={start} onChange={(e) => setStart(e.target.value)} /></label>
            <label style={{ flex: 1, minWidth: 0 }}><span style={S.obLabel}>Fin</span><input type="date" style={S.input} value={end} onChange={(e) => setEnd(e.target.value)} /></label>
          </div>
        ) : <div style={{ fontSize: 12.5, opacity: 0.65, marginBottom: 12 }}>Du {new Date(s0).toLocaleDateString("fr-FR")} au {new Date(e0).toLocaleDateString("fr-FR")}</div>}
        <div style={S.miniLabel}>Nom du défi</div>
        <input style={{ ...S.input, margin: "6px 0 12px" }} value={title} maxLength={60} placeholder={autoTitle} onChange={(e) => setTitle(e.target.value)} />
        <div style={S.miniLabel}>Inviter ({inv.length})</div>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6, marginTop: 6 }}>
          {friends.map((f) => { const on = inv.includes(f.user_id); return (
            <button key={f.user_id} onClick={() => setInv((p) => on ? p.filter((x) => x !== f.user_id) : [...p, f.user_id])} style={{ ...S.bestRow, ...(on ? S.meRow : {}) }}>
              <span style={{ ...S.checkBtn, width: 26, height: 26, fontSize: 13, ...(on ? S.checkOn : {}) }}>✓</span>
              <span style={{ flex: 1, textAlign: "left", fontWeight: 700 }}>@{f.pseudo}</span>
              {!f.stats && <span style={{ fontSize: 11, opacity: 0.55 }}>stats privées</span>}
            </button>); })}
        </div>
        <button style={{ ...S.btnPrimary, width: "100%", padding: 14, marginTop: 14, opacity: ok ? 1 : 0.45 }} disabled={!ok}
          onClick={() => onCreate({ title: (title.trim() || autoTitle).slice(0, 60), metric, ex_key: metric === "e1rm" ? exKey : null, start_at: s0, end_at: e0 }, inv)}>Lancer le défi 🔥</button>
      </div>
    </div>
  );
}
