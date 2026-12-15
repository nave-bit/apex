import { useState, useEffect, useMemo, useRef, lazy, Suspense } from "react";
import { migrateRanks, recordRank, rankDates } from "./ranks/engine.js";
import RankProgressPage from "./ranks/RankProgressPage.jsx";
import { ApexWordmark, SplashScreen } from "./components/Logo.jsx";
import { BottomNav } from "./components/Nav.jsx";
import { ExoCtx, GymPicker, Toast, computeExStats } from "./components/widgets.jsx";
import { EXERCISES, EX_BY_KEY, MUSCLES, installCustomExercises, refreshExercises, syncVariantChoice } from "./data/exercises.jsx";
import { CustomExerciseSheet } from "./screens/CustomExercise.jsx";
import { applySuggestionStatuses, fetchMySuggestionStatuses } from "./lib/exSuggest.js";
import { TIERS, scoreToRank } from "./data/tiers.js";
import { hasConsent } from "./lib/consent.js";
import { bestPerfOf, fmt1RM, rankTop, scoreToRatio, setPerf, setValid, uid } from "./lib/helpers.jsx";
import { isPlainObj, safeDataImg, safeYtId, sanitizeJson } from "./lib/security.js";
import { K, store } from "./lib/storage.js";
import { pruneLog } from "./data/foods.js";
import { Nutrition } from "./screens/Nutrition.jsx";
import { getSupabase } from "./lib/supabase.js";
import { _wiping, bundleHasData, cloudSync, getLocalOwner, getLocalTs, mergeBundles, readLocalBundle, setLocalOwner, setLocalTs, wipeLocalData, writeLocalBundle } from "./lib/sync.js";
import { AnomalyModal, computeAllAnomalies, computeStagnation, getSW, sessionAnomalies } from "./lib/training.jsx";
import { XP_PER_SET, computeXpFromHistory, levelFromLifetime, lifetimeXpFromHistory, perfMultiplier, regularityMultiplier, sessionXp } from "./lib/xp.js";
import { RankBadge, RankCtx, RankDetailModal, computeRankState } from "./ranks/RankBadge.jsx";
import { ConsentGate, FullLoader, PseudoGate, Welcome } from "./screens/Account.jsx";
import { exportRoutine } from "./screens/DataTab.jsx";
import { ExoDetail, ExosHub } from "./screens/Exercises.jsx";
import { Home, Journal, ProfilHub } from "./screens/Home.jsx";
import { SeancesHub } from "./screens/Ranks.jsx";
import { buildPublicStats, socialApi } from "./social/api.js";
import { KEYFRAMES, S } from "./styles.js";
import { ProfilePic, applyTheme, avatarThumb } from "./theme/themes.jsx";
import { isWarmup, workSetCount } from "./lib/setTypes.js";

/* ------------------- Écrans chargés à la demande (lazy) -------------------
   Ces écrans ne sont pas nécessaires à l'ouverture de l'appli : ils sont mis dans des
   fichiers séparés et téléchargés en arrière-plan juste après le démarrage (prefetchScreens),
   ce qui allège le chargement initial sans attente visible. */
const loaders = {
  onboarding: () => import("./screens/Onboarding.jsx"),
  celebration: () => import("./screens/Celebration.jsx"),
  routine: () => import("./screens/RoutineEditor.jsx"),
  friends: () => import("./social/Friends.jsx"),
};
const lazyNamed = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));
const Onboarding = lazyNamed(loaders.onboarding, "Onboarding");
const Celebration = lazyNamed(loaders.celebration, "Celebration");
const RoutineUpdateModal = lazyNamed(loaders.celebration, "RoutineUpdateModal");
const RoutineEditor = lazyNamed(loaders.routine, "RoutineEditor");
const SessionLogger = lazyNamed(loaders.routine, "SessionLogger");
const FriendsHub = lazyNamed(loaders.friends, "FriendsHub");
// Précharge les écrans en tâche de fond (et donc les met en cache pour le mode hors-ligne).
function prefetchScreens() {
  const run = () => Object.values(loaders).forEach((load) => load().catch(() => {}));
  if (typeof window !== "undefined" && "requestIdleCallback" in window) window.requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 1500);
}

export default function App() {
  const [ready, setReady] = useState(() => EXERCISES.length > 0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let off = false;
    refreshExercises().then(() => {
      if (off) return;
      if (EXERCISES.length) setReady(true); else setFailed(true);
    });
    return () => { off = true; };
  }, [attempt]);
  useEffect(() => { prefetchScreens(); }, []);
  if (!ready) return failed
    ? <FullLoader text="Impossible de charger les exercices (connexion ?)" onRetry={() => { setFailed(false); setAttempt((n) => n + 1); }} />
    : <FullLoader text="Chargement des exercices…" />;
  return <AppMain />;
}

/* Molette et glisser-déposer à la souris sur les rangées qui défilent horizontalement (.apx-seg). */
function useHorizontalScrollHelpers() {
  useEffect(() => {
    const onWheel = (e) => {
      const el = e.target.closest?.(".apx-seg, .apx-chips");
      if (!el || el.scrollWidth <= el.clientWidth || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      el.scrollLeft += e.deltaY; e.preventDefault();
    };
    let drag = null;
    const onDown = (e) => { const el = e.target.closest?.(".apx-seg"); if (el && e.pointerType === "mouse" && el.scrollWidth > el.clientWidth) drag = { el, x: e.clientX, left: el.scrollLeft, moved: false }; };
    const onMove = (e) => { if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 4) drag.moved = true; drag.el.scrollLeft = drag.left - dx; };
    const onUp = (e) => { if (drag?.moved) { const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); }; window.addEventListener("click", stop, { capture: true, once: true }); } drag = null; };
    document.addEventListener("wheel", onWheel, { passive: false });
    document.addEventListener("pointerdown", onDown); document.addEventListener("pointermove", onMove); document.addEventListener("pointerup", onUp);
    return () => { document.removeEventListener("wheel", onWheel); document.removeEventListener("pointerdown", onDown); document.removeEventListener("pointermove", onMove); document.removeEventListener("pointerup", onUp); };
  }, []);
}

function AppMain() {
  useHorizontalScrollHelpers();
  const [profile, setProfile] = useState(() => store.get(K.profile, null));
  const [onboarded, setOnboarded] = useState(() => store.get(K.onboarded, false));
  const [tab, setTab] = useState("accueil");
  const tabRef = useRef("accueil"); tabRef.current = tab; // onglet courant, lu par les minuteries
  const [profilSub, setProfilSub] = useState("rangs");
  const [seancesSub, setSeancesSub] = useState("base");
  const [exosSub, setExosSub] = useState("catalogue");
  const [journalSub, setJournalSub] = useState("historique");
  const [amisSub, setAmisSub] = useState("amis");
  const [socialCount, setSocialCount] = useState(0);
  const [exoDetail, setExoDetail] = useState(null); // clé de l'exo dont la fiche est ouverte
  const [lifts, setLifts] = useState(() => store.get(K.lifts, {}));
  const [prs, setPrs] = useState(() => store.get(K.prs, {}));
  const [routines, setRoutines] = useState(() => store.get(K.routines, []));
  const [history, setHistory] = useState(() => store.get(K.history, []));
  const [cardio, setCardio] = useState(() => store.get(K.cardio, []));
  // xp: { muscleKey: { xp, lastTs } }
  const [xpRaw, setXpRaw] = useState(() => store.get(K.xp, {}));
  const [editingRoutine, setEditingRoutine] = useState(null);
  // Séance en cours, persistée localement : { routine, data, startedAt, pinned }.
  // Elle survit à une fermeture/rechargement de la page ; on ne l'efface qu'à l'enregistrement ou à l'abandon.
  const [live, setLive] = useState(() => store.get("apex_live", null));
  const [liveOpen, setLiveOpen] = useState(() => !!store.get("apex_live", null));
  // Photos d'exercices (image de profil) : { [exKey]: dataUrl }
  const [exPhotos, setExPhotos] = useState(() => store.get(K.exphotos, {}));
  const setExPhoto = (exKey, dataUrl) => setExPhotos((p) => { const n = { ...p }; if (dataUrl) n[exKey] = dataUrl; else delete n[exKey]; return n; });
  // Vidéos YouTube personnalisées par exercice : { [exKey]: videoId }
  const [exVids, setExVids] = useState(() => store.get(K.exvids, {}));
  // Variante choisie par exercice (poids libre / machine / poulie / poids du corps)
  const [exVariants, setExVariants] = useState(() => store.get(K.exvariants, {}));
  useEffect(() => store.set(K.exvariants, exVariants), [exVariants]);
  syncVariantChoice(exVariants);
  // Exercices créés par l'utilisateur (jamais classés tant qu'ils ne sont pas validés par l'admin)
  const [customEx, setCustomEx] = useState(() => { const v = store.get(K.customex, []); return Array.isArray(v) ? v : []; });
  useEffect(() => store.set(K.customex, customEx), [customEx]);
  installCustomExercises(customEx);
  const [exEditor, setExEditor] = useState(null); // { initial, onCreated }
  const openExEditor = (initial = {}, onCreated = null) => setExEditor({ initial, onCreated });
  const editCustomEx = (key) => { const c = customEx.find((x) => x.key === key); if (c) openExEditor(c); };
  const saveCustomEx = (rec, opts = {}) => {
    const next = customEx.some((x) => x.key === rec.key) ? customEx.map((x) => (x.key === rec.key ? rec : x)) : [rec, ...customEx];
    setCustomEx(next);
    installCustomExercises(next); // tout de suite : l'exo peut être ajouté à la séance dans la foulée
    if (opts.keepOpen) return;
    const cb = exEditor?.onCreated; setExEditor(null);
    if (cb) cb(rec.key);
  };
  const archiveCustomEx = (key, archived = true) => setCustomEx((prev) => prev.map((x) => (x.key === key ? { ...x, archived, updatedAt: Date.now() } : x)));
  const setExVariant = (exKey, type) => setExVariants((p) => ({ ...p, [exKey]: type }));
  const setExVid = (exKey, videoId) => setExVids((p) => { const n = { ...p }; if (videoId) n[exKey] = videoId; else delete n[exKey]; return n; });
  // Salles de sport : [{ id, name, createdAt, lastUsed }]
  const [gyms, setGyms] = useState(() => store.get(K.gyms, []));
  // Pic d'XP cumulée (le niveau ne redescend jamais)
  const [lifetimePeak, setLifetimePeak] = useState(() => Number(store.get(K.lifetime, 0)) || 0);
  const [pendingStart, setPendingStart] = useState(null); // routine en attente du choix de salle
  // Objectifs datés : [{ id, exKey, weight, reps, deadline, startPerf, createdAt }]
  const [goals, setGoals] = useState(() => store.get(K.goals, []));
  // Journal alimentaire (entrées par jour) et aliments créés par l'utilisateur
  const [foodLog, setFoodLog] = useState(() => { const v = store.get(K.food, []); return Array.isArray(v) ? pruneLog(v) : []; });
  const [myFoods, setMyFoods] = useState(() => { const v = store.get(K.myfoods, []); return Array.isArray(v) ? v : []; });
  useEffect(() => store.set(K.goals, goals), [goals]);
  const [focusSessionId, setFocusSessionId] = useState(null);
  const goToSession = (id) => { setExoDetail(null); setFocusSessionId(id); setJournalSub("historique"); setTab("journal"); };
  const goTo = (t, sub) => { setTab(t); if (sub) ({ seances: setSeancesSub, exos: setExosSub, journal: setJournalSub, profil: setProfilSub, amis: setAmisSub })[t]?.(sub); try { window.scrollTo({ top: 0 }); } catch {} };
  const [celebration, setCelebration] = useState(null);
  const [toast, setToast] = useState("");
  const [account, setAccount] = useState(null);
  // Session suivie pour toute l'appli (on reste connecté d'une ouverture à l'autre).
  const [authState, setAuthState] = useState("checking"); // checking | ready | off
  const [syncStatus, setSyncStatus] = useState("idle");   // idle | pulling | done | error
  const [welcomeChoice, setWelcomeChoice] = useState(() => store.get("apex_welcome_choice", null));
  const [syncRetry, setSyncRetry] = useState(0);
  const consentOk = !!account && hasConsent(account);
  // Compte sans pseudo public (créé avant cette version, ou connecté avec des données déjà présentes) :
  // on demande un pseudo unique une fois, après la synchro.
  const [needPseudo, setNeedPseudo] = useState(false);
  useEffect(() => {
    if (!account?.id || !consentOk || syncStatus !== "done" || !onboarded) { setNeedPseudo(false); return; }
    let dead = false;
    socialApi().then((a) => a && a.myProfile()).then((me) => { if (!dead) setNeedPseudo(!me?.pseudo); }).catch(() => {});
    return () => { dead = true; };
  }, [account?.id, consentOk, syncStatus, onboarded]);
  // Statut des exercices perso proposés à l'admin (en attente / validé / refusé).
  useEffect(() => {
    if (!account?.id || !consentOk || syncStatus !== "done" || !customEx.some((c) => c.suggestion)) return;
    let dead = false;
    fetchMySuggestionStatuses().then((st) => { if (!dead && st) setCustomEx((prev) => applySuggestionStatuses(prev, st)); });
    return () => { dead = true; };
  }, [account?.id, consentOk, syncStatus]);
  useEffect(() => {
    let unsub = null, alive = true;
    const t = setTimeout(() => alive && setAuthState((s) => (s === "checking" ? "off" : s)), 7000); // hors-ligne : on n'attend pas
    getSupabase().then((client) => {
      if (!alive) return;
      if (!client) { setAuthState("off"); return; }
      client.auth.getSession().then(({ data }) => { if (!alive) return; setAccount(data?.session?.user || null); setAuthState("ready"); })
        .catch(() => alive && setAuthState("off"));
      const { data: sub } = client.auth.onAuthStateChange((_ev, session) => { setAccount((prev) => (prev?.id === session?.user?.id ? prev : (session?.user || null))); });
      unsub = () => sub.subscription.unsubscribe();
    });
    return () => { alive = false; clearTimeout(t); unsub && unsub(); };
  }, []);
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => { if (profile) store.set(K.profile, profile); }, [profile]);
  useEffect(() => { applyTheme(profile?.theme || "perle"); }, [profile?.theme]);
  useEffect(() => store.set(K.onboarded, onboarded), [onboarded]);
  useEffect(() => store.set(K.lifts, lifts), [lifts]);
  useEffect(() => store.set(K.prs, prs), [prs]);
  useEffect(() => store.set(K.routines, routines), [routines]);
  useEffect(() => store.set(K.history, history), [history]);
  useEffect(() => store.set(K.cardio, cardio), [cardio]);
  useEffect(() => store.set(K.xp, xpRaw), [xpRaw]);
  useEffect(() => store.set(K.exphotos, exPhotos), [exPhotos]);
  useEffect(() => store.set(K.exvids, exVids), [exVids]);
  useEffect(() => store.set(K.gyms, gyms), [gyms]);
  useEffect(() => store.set(K.lifetime, lifetimePeak), [lifetimePeak]);
  useEffect(() => store.set(K.food, foodLog), [foodLog]);
  useEffect(() => store.set(K.myfoods, myFoods), [myFoods]);
  useEffect(() => { store.set("apex_live", live); }, [live]);

  // Demande au navigateur de CONSERVER les données du site (évite l'effacement automatique,
  // notamment sur mobile/iOS). Les séances créées restent donc enregistrées entre les mises à jour.
  useEffect(() => {
    try {
      if (navigator.storage && navigator.storage.persist) {
        navigator.storage.persisted().then((p) => { if (!p) navigator.storage.persist().catch(() => {}); }).catch(() => {});
      }
    } catch {}
  }, []);

  /* --------- SYNCHRO CLOUD : tire à la connexion, pousse aux changements --------- */
  const syncReady = useRef(false);
  // À la connexion : fusion NON destructive (on n'écrase jamais du plein par du vide)
  useEffect(() => {
    if (!account?.id) { syncReady.current = false; setSyncStatus("idle"); return; }
    // Les données de l'appareil appartiennent à UN AUTRE compte : on ne les mélange jamais.
    // (Elles sont déjà sauvegardées sur le compte d'origine.) On repart d'un appareil vide.
    const owner = getLocalOwner();
    if (owner && owner !== account.id) { wipeLocalData(); window.location.reload(); return; }
    if (!consentOk) { syncReady.current = false; setSyncStatus("idle"); return; }
    let cancelled = false;
    const localOnboarded = !!store.get(K.onboarded, false);
    setSyncStatus("pulling");
    (async () => {
      const client = await getSupabase();
      if (!client || cancelled) { if (!cancelled) setSyncStatus("error"); return; }
      const res = await cloudSync.pull(client, account.id);
      if (cancelled || !res.ok) { if (!res.ok) { console.warn("APEX pull:", res.error?.message); setSyncStatus("error"); } return; }

      if (_wiping) return;
      const localHas = bundleHasData(readLocalBundle());
      const cloudHas = bundleHasData(res.data);
      const localTs = getLocalTs();

      const adoptCloud = () => {
        const changed = writeLocalBundle(res.data);
        setLocalTs(res.updatedAt || Date.now()); // évite une boucle de rechargement
        setLocalOwner(account.id);
        // 1re connexion sur cet appareil (pas encore de profil local) : on recharge toujours.
        if (changed && (!localOnboarded || !sessionStorage.getItem("apex_synced_once"))) {
          sessionStorage.setItem("apex_synced_once", "1");
          window.location.reload();
          return true;
        }
        return false;
      };

      if (!cloudHas) {
        // Cloud vide/insignifiant -> on envoie le local, JAMAIS l'inverse
        if (localHas) await cloudSync.push(client, account.id);
      } else if (!localHas) {
        // Local vide, cloud plein -> on adopte le cloud
        if (adoptCloud()) return;
      } else {
        // Les deux ont des données -> FUSION non destructive (aucune séance créée n'est perdue)
        const cloudNewer = res.updatedAt > localTs;
        const merged = mergeBundles(readLocalBundle(), res.data, cloudNewer);
        const changed = writeLocalBundle(merged);
        setLocalTs(Date.now()); // le local contient désormais la fusion (la version la plus complète)
        setLocalOwner(account.id);
        if (changed && !sessionStorage.getItem("apex_synced_once")) {
          sessionStorage.setItem("apex_synced_once", "1");
          window.location.reload();
          return;
        }
        // pousse la fusion vers le cloud pour que les deux côtés convergent
        await cloudSync.push(client, account.id);
      }
      setLocalOwner(account.id); // l'appareil contient désormais les données de CE compte
      syncReady.current = true;
      setSyncStatus("done");
    })();
    return () => { cancelled = true; };
  }, [account?.id, consentOk, syncRetry]);

  // Pousse (anti-rebond) à chaque modification quand l'utilisateur est connecté
  useEffect(() => {
    if (!account?.id || !consentOk || !syncReady.current) return;
    setLocalTs(Date.now()); // marque le local comme la version la plus récente
    const t = setTimeout(async () => {
      const client = await getSupabase();
      if (client) cloudSync.push(client, account.id);
    }, 1200);
    return () => clearTimeout(t);
  }, [account?.id, profile, lifts, prs, routines, history, cardio, xpRaw, onboarded, gyms, lifetimePeak, goals, foodLog, myFoods, customEx]);

  // Mode hors-ligne : enregistre le service worker dès le démarrage (met l'appli en cache).
  useEffect(() => { getSW(); }, []);
  // Retour du réseau : envoie tout de suite ce qui a été fait hors-ligne.
  useEffect(() => {
    if (!account?.id) return;
    const onOnline = async () => { if (!syncReady.current) return; const client = await getSupabase(); if (client) cloudSync.push(client, account.id); };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [account?.id]);

  // Filet de sécurité : pousse aussi quand l'onglet passe en arrière-plan (capte les mesures)
  useEffect(() => {
    if (!account?.id) return;
    const flush = async () => {
      if (document.visibilityState === "hidden" && syncReady.current) {
        const client = await getSupabase();
        if (client) cloudSync.push(client, account.id);
      }
    };
    document.addEventListener("visibilitychange", flush);
    return () => document.removeEventListener("visibilitychange", flush);
  }, [account?.id]);

  const flash = (m) => { setToast(m); setTimeout(() => setToast(""), 2400); };
  const bw = Number(profile?.bodyweight) || 0;

  // XP dérivée de TOUT l'historique (rétroactif : les imports comptent)
  const xpData = useMemo(() => computeXpFromHistory(history, bw), [history, bw]);
  const xpNow = useMemo(() => {
    const out = {}; MUSCLES.forEach((m) => (out[m.key] = xpData[m.key]?.xp || 0)); return out;
  }, [xpData]);
  // Niveau CUMULATIF : somme de l'XP de toutes les séances, jamais de baisse.
  const lifetimeXp = useMemo(() => lifetimeXpFromHistory(history, bw), [history, bw]);
  const totalXp = Math.max(lifetimeXp, lifetimePeak);
  useEffect(() => { if (lifetimeXp > lifetimePeak) setLifetimePeak(Math.round(lifetimeXp)); }, [lifetimeXp]);
  const levelInfo = useMemo(() => levelFromLifetime(totalXp), [totalXp]);

  // Records par exo (depuis l'historique) : PR poids (avec reps) et PR reps (avec poids)
  const exStats = useMemo(() => computeExStats(history), [history]);
  // Séances suspectes (durée > 3 h, perf inhabituelle) : { [id]: [...] }
  const anomalies = useMemo(() => computeAllAnomalies(history, bw), [history, bw]);
  const anomalyCount = Object.keys(anomalies).length;
  const stagnation = useMemo(() => computeStagnation(history, bw), [history, bw]);
  const addGoal = (g) => setGoals((p) => [...p.filter((x) => x.exKey !== g.exKey), { id: uid(), createdAt: Date.now(), startPerf: lifts[g.exKey]?.best1RM || 0, ...g }]);
  const removeGoal = (id) => setGoals((p) => p.filter((x) => x.id !== id));
  const confirmAnomaly = (id) => setHistory((p) => p.map((s) => s.id === id ? { ...s, anomalyOk: true } : s));
  const [pendingAnomaly, setPendingAnomaly] = useState(null); // { session, issues } en fin de séance
  // Migration douce : les séries au poids du corps comptent désormais dans les 1RM.
  // On ne fait que RELEVER les records (max), jamais les baisser.
  useEffect(() => {
    if (!bw || !history.length) return;
    setLifts((prev) => {
      let changed = false; const next = { ...prev };
      history.forEach((s) => (s.exercises || []).forEach((se) => {
        const ex = EX_BY_KEY[se.key]; if (!ex) return;
        const b = bestPerfOf(ex, se.sets, bw);
        if (b > (next[se.key]?.best1RM || 0)) { next[se.key] = { history: [], ...next[se.key], best1RM: b }; changed = true; }
      }));
      return changed ? next : prev;
    });
  }, [bw]);
  // Recalcule les records des exos touchés après modification/suppression d'une séance.
  const rebuildLiftsFor = (keys, newHistory) => setLifts((prev) => {
    const next = { ...prev };
    keys.forEach((k) => {
      const ex = EX_BY_KEY[k]; if (!ex) return;
      const rec = prev[k] || { history: [] };
      let best = (rec.history || []).reduce((m, h) => Math.max(m, Number(h.e1rm) || 0), 0); // saisies manuelles
      newHistory.forEach((s) => { const se = s.exercises?.find((e) => e.key === k); if (se) best = Math.max(best, bestPerfOf(ex, se.sets, bw)); });
      next[k] = { ...rec, best1RM: best };
    });
    return next;
  });
  const updateSession = (id, upd) => {
    const old = history.find((s) => s.id === id);
    const next = history.map((s) => s.id === id ? { ...s, ...upd } : s).sort((a, b) => +new Date(b.date) - +new Date(a.date));
    setHistory(next);
    const keys = new Set([...(old?.exercises || []), ...(upd.exercises || [])].map((e) => e.key));
    rebuildLiftsFor(keys, next);
    if (upd.gymId) setGyms((g) => g.map((x) => x.id === upd.gymId ? { ...x, lastUsed: Math.max(x.lastUsed || 0, +new Date(upd.date || Date.now())) } : x));
  };
  const deleteSession = (id) => {
    const old = history.find((s) => s.id === id);
    const next = history.filter((s) => s.id !== id);
    setHistory(next);
    rebuildLiftsFor(new Set((old?.exercises || []).map((e) => e.key)), next);
  };
  const addGym = (name) => { const g = { id: uid(), name: name.trim(), createdAt: Date.now(), lastUsed: Date.now() }; setGyms((p) => [...p, g]); return g; };

  /* ---- Rangs (voir src/ranks/) ----
     - rang par MUSCLE : moyenne des niveaux des exos qui le travaillent (comme avant), « Non classé »
       tant qu'il n'y a pas assez d'exercices / de séances pour ce muscle ;
     - rang GLOBAL (bloqué) : il faut N exercices au niveau d'un rang pour l'obtenir (RANK_REQUIREMENTS).
     ranks (apex_ranks) ne sert qu'à dater les rangs obtenus et garder l'ancien rang pour mémoire. */
  const [ranks, setRanks] = useState(() => store.get(K.ranks, null));
  useEffect(() => { if (ranks) store.set(K.ranks, ranks); }, [ranks]);
  const rankCtxArgs = () => ({ exercises: EX_BY_KEY, now: Date.now() });
  const rankStateFrom = (liftsArg, historyArg) => computeRankState(liftsArg, historyArg, bw, rankCtxArgs());
  const rankData = useMemo(() => rankStateFrom(lifts, history), [lifts, history, bw, EXERCISES.length, exVariants, customEx]);
  const muscleScores = rankData.muscleScores;
  const overall = rankData.score;
  // Migration unique (ancien système ou défis) : l'ancien rang est gardé pour mémoire.
  useEffect(() => {
    if (ranks?.version >= 4 || !EXERCISES.length) return;
    let legacy = null;
    if (!ranks && rankData.legacyOverall > 0) { const r = scoreToRank(rankData.legacyOverall); legacy = { tier: r.tier.key, label: `${r.tier.label} ${r.sub}` }; }
    setRanks(migrateRanks(ranks, legacy, rankCtxArgs()));
  }, [ranks, EXERCISES.length]);
  // Date le 1er passage dans chaque rang global.
  useEffect(() => {
    if (!(ranks?.version >= 4)) return;
    const next = recordRank(ranks, rankData.g.tierIdx, rankCtxArgs());
    if (next !== ranks) setRanks(next);
  }, [ranks, rankData.g.tierIdx]);
  // Page « Progression du rang » + filtre de rang dans l'onglet Exos.
  const [rankPage, setRankPage] = useState(false);
  const openRankPage = () => { setRankView(null); setRankPage(true); };
  const [exoTierFilter, setExoTierFilter] = useState([]);
  const showExosOfTier = (tierIdx) => { setRankPage(false); setExoTierFilter(tierIdx == null ? [] : [tierIdx]); goTo("exos", "catalogue"); };
  const targetForTier = (exKey, tierIdx) => {
    const ex = EX_BY_KEY[exKey]; if (!ex || !bw) return null;
    const v = Math.ceil(scoreToRatio((tierIdx + 0.001) / TIERS.length) * rankTop(ex, bw));
    return ex.isTime ? `Objectif : tenir ${v} s` : `Objectif : 1RM ${fmt1RM(ex, v)} (actuel ${fmt1RM(ex, lifts[exKey]?.best1RM)})`;
  };
  // Résumé public (amis / classements / défis) — publié automatiquement si un pseudo public existe.
  const myStats = useMemo(() => buildPublicStats({ history, lifts, bw, levelInfo, overall, muscleScores, exStats }), [history, lifts, bw, levelInfo.level, overall, muscleScores, exStats]);
  useEffect(() => {
    if (!account?.id || !consentOk || !profile?.publicPseudo) return;
    const t = setTimeout(async () => {
      try { const a = await socialApi(); if (a) await a.saveProfile({ pseudo: profile.publicPseudo, share: profile.shareStats === true, stats: myStats }); }
      catch (e) { console.warn("APEX profil public :", e?.message); }
    }, 3000);
    return () => clearTimeout(t);
  }, [account?.id, myStats, profile?.publicPseudo, profile?.shareStats]);
  // Photo de profil visible par les amis (chat) : on publie une miniature quand elle change.
  useEffect(() => {
    if (!account?.id || !consentOk || !profile?.publicPseudo) return;
    let alive = true;
    const t = setTimeout(async () => {
      try {
        const thumb = profile.avatar ? await avatarThumb(profile.avatar) : null;
        const key = `apex_avatar_pub_${account.id}`, sig = thumb ? `${thumb.length}:${thumb.slice(-48)}` : "none";
        let last = null; try { last = localStorage.getItem(key); } catch {}
        if (!alive || last === sig) return;
        const a = await socialApi(); if (!a?.saveAvatar) return;
        await a.saveAvatar(thumb);
        try { localStorage.setItem(key, sig); } catch {}
      } catch (e) { console.warn("APEX photo de profil :", e?.message); } // ex. avatars.sql pas encore lancé : on réessaiera
    }, 2000);
    return () => { alive = false; clearTimeout(t); };
  }, [account?.id, consentOk, profile?.publicPseudo, profile?.avatar]);
  // Pastille de l'onglet Amis : demandes reçues + invitations à des défis.
  useEffect(() => {
    if (!account?.id || !consentOk) { setSocialCount(0); return; }
    const refresh = async () => {
      try { const a = await socialApi(); if (!a) return; const [rows, chs, th] = await Promise.all([a.overview(), a.challenges(), a.threads ? a.threads().catch(() => []) : []]);
        const unread = (Array.isArray(th) ? th : []).reduce((n, t) => n + Math.max(0, Number(t?.unread) || 0), 0);
        setSocialCount(rows.filter((r) => r.status === "pending" && r.incoming).length + chs.filter((c) => c.people.some((p) => p.user_id === a.uid && p.status === "invited")).length + unread);
      } catch {}
    };
    refresh();
    const onVis = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVis);
    const t = setInterval(() => document.visibilityState === "visible" && tabRef.current !== "amis" && refresh(), 60000);
    return () => { document.removeEventListener("visibilitychange", onVis); clearInterval(t); };
  }, [account?.id, consentOk]);
  // --- Rangs : dates d'obtention, déverrouillage, fiche détaillée ---
  const rankHist = useMemo(() => rankDates(ranks), [ranks]);
  const unlockedIdx = useMemo(() => {
    let mx = rankHist.maxIdx;
    if (overall > 0) mx = Math.max(mx, scoreToRank(overall).tierIdx);
    MUSCLES.forEach((m) => { const sc = muscleScores[m.key] || 0; if (sc > 0) mx = Math.max(mx, scoreToRank(sc).tierIdx); });
    return mx;
  }, [rankHist, overall, muscleScores]);
  const [rankView, setRankView] = useState(null); // { tierIdx, muscleKey }
  const rankCtxValue = useMemo(() => ({
    openRank: (tierIdx, muscleKey) => setRankView({ tierIdx, muscleKey: muscleKey || null }),
    unlockedIdx, rankDates: rankHist.dates,
    rankG: rankData.g, rankScore: rankData.score, openRankPage,
  }), [unlockedIdx, rankHist, rankData, ranks, history, bw]);
  const loggedCount = Object.values(lifts).filter((l) => l?.best1RM).length;

  const lastSessionSets = (exKey) => { for (const s of history) { const f = s.exercises?.find((e) => e.key === exKey); if (f) return f.sets; } return null; };
  const progressionFor = (exKey) => {
    const ex = EX_BY_KEY[exKey]; const pts = [];
    [...history].reverse().forEach((s) => { const f = s.exercises?.find((e) => e.key === exKey); if (!f) return;
      let best = 0, bestSet = null; f.sets.forEach((st) => { const e = setPerf(ex, st, bw); if (e > best) { best = e; bestSet = st; } });
      if (best > 0) pts.push({ date: s.date, value: best, sessionId: s.id,
        weight: bestSet && !ex.isTime ? Number(bestSet.weight) || null : null,
        reps: bestSet && !ex.isTime ? Number(bestSet.reps) || null : null,
        secs: bestSet && ex.isTime ? Number(bestSet.secs) || null : null }); });
    return pts;
  };
  // nombre de séances où l'exo apparaît
  const exoCount = (exKey) => history.filter((s) => s.exercises?.some((e) => e.key === exKey)).length;
  // poids max soulevé par séance (pour le graphe poids/date)
  const weightHistoryFor = (exKey) => {
    const pts = [];
    [...history].reverse().forEach((s) => { const f = s.exercises?.find((e) => e.key === exKey); if (!f) return;
      let maxW = 0, bestSet = null; f.sets.forEach((st) => { if (isWarmup(st)) return; const w = Number(st.weight) || 0; if (w > maxW) { maxW = w; bestSet = st; } });
      if (maxW > 0) pts.push({ date: s.date, value: maxW, sessionId: s.id, weight: maxW, reps: bestSet ? Number(bestSet.reps) || null : null }); });
    return pts;
  };

  const setBestLift = (exKey, e1rm, weight, reps) => setLifts((prev) => {
    const rec = prev[exKey] || { history: [] };
    const hist = [{ date: new Date().toISOString(), weight, reps, e1rm }, ...(rec.history || [])].slice(0, 50);
    return { ...prev, [exKey]: { best1RM: Math.max(e1rm, rec.best1RM || 0), history: hist } };
  });
  const setPR = (exKey, val) => setPrs((prev) => ({ ...prev, [exKey]: val }));

  // estime l'XP d'une séance (pour le message ; l'XP réelle est recalculée depuis l'historique)
  const grantXp = (sessionExercises) => {
    const reg = regularityMultiplier(history);
    const gain = {};
    sessionExercises.forEach((se) => {
      const ex = EX_BY_KEY[se.key]; if (!ex) return;
      se.sets.forEach((set) => {
        if (!setValid(ex, set)) return;
        const mult = perfMultiplier(ex, set, bw) * reg;
        Object.entries(ex.muscles).forEach(([mk, w]) => { gain[mk] = (gain[mk] || 0) + XP_PER_SET * w * mult; });
      });
    });
    return gain;
  };

  const saveRoutine = (r) => { setRoutines((prev) => prev.some((x) => x.id === r.id) ? prev.map((x) => x.id === r.id ? r : x) : [...prev, r]); setEditingRoutine(null); flash("Séance enregistrée ✓"); setTab("seances"); };
  const deleteRoutine = (id) => setRoutines((prev) => prev.filter((r) => r.id !== id));
  const addPreset = (preset) => { setRoutines((prev) => [...prev, { ...preset, id: uid(), preset: false, exercises: preset.exercises.map((e) => ({ ...e })) }]); flash("Séance ajoutée à tes séances ✓"); };

  // Séance terminée en attente de choix : conserver la routine d'origine ou la mettre à jour.
  const [pendingFinish, setPendingFinish] = useState(null);

  // La séance réalisée diffère-t-elle de la routine enregistrée ? (exos ajoutés/retirés/réordonnés, nb de séries changé)
  const sessionDiffersFromRoutine = (session) => {
    const r = routines.find((x) => x.id === session.routineId);
    if (!r) return null; // routine non enregistrée (préconstruite lancée direct…) → pas de question
    const a = (r.exercises || []).map((e) => `${e.key}:${e.sets || 3}`).join("|");
    const b = (session.exercises || []).map((e) => `${e.key}:${workSetCount(e.sets)}`).join("|"); // échauffements non comptés
    return a !== b ? r : null;
  };

  const completeSession = (session, skipCheck = false) => {
    if (!skipCheck && !session.anomalyOk) {
      const issues = sessionAnomalies(session, history, bw);
      if (issues.length) { setPendingAnomaly({ session, issues }); return; }
    }
    setPendingAnomaly(null);
    const changed = sessionDiffersFromRoutine(session);
    if (changed) { setPendingFinish({ session, routine: changed }); return; }
    finalizeSession(session, false);
  };

  const finalizeSession = (session, updateRoutine) => {
    setPendingFinish(null);
    if (updateRoutine) {
      // La routine adopte la structure réellement effectuée aujourd'hui.
      setRoutines((prev) => prev.map((r) => r.id !== session.routineId ? r : {
        ...r,
        exercises: session.exercises.map((se) => {
          const old = (r.exercises || []).find((e) => e.key === se.key);
          // reps visées = dernière série normale (ni échauffement ni dégressive)
          const lastReps = ([...se.sets].reverse().find((s) => s.reps && !s.type) || [...se.sets].reverse().find((s) => s.reps && !isWarmup(s)))?.reps;
          return { key: se.key, sets: workSetCount(se.sets), targetReps: Number(lastReps) || old?.targetReps || 8, rest: se.rest || old?.rest || 90, ...(se.ss ? { ss: se.ss } : {}) };
        }),
      }));
      flash("Routine mise à jour ✓");
    }
    // état AVANT
    const beforeLevel = levelInfo.level;
    const beforeTotal = totalXp;
    const beforeOverall = overall;
    const before1RM = {}; session.exercises.forEach((se) => (before1RM[se.key] = lifts[se.key]?.best1RM || 0));
    grantXp(session.exercises);

    const newHistory = [{ ...session, id: uid(), date: new Date().toISOString() }, ...history].slice(0, 5000);
    if (session.gymId) setGyms((g) => g.map((x) => x.id === session.gymId ? { ...x, lastUsed: Date.now() } : x));
    setHistory(newHistory);
    const newLifts = { ...lifts };
    session.exercises.forEach((se) => { const ex = EX_BY_KEY[se.key]; if (!ex) return;
      const best = bestPerfOf(ex, se.sets, bw);
      if (best > 0) { const rec = newLifts[ex.key] || { history: [] }; newLifts[ex.key] = { best1RM: Math.max(best, rec.best1RM || 0), history: rec.history || [] }; } });
    setLifts(newLifts);
    setLive(null); setLiveOpen(false);

    // état APRÈS (recalculé sur les nouvelles données)
    // XP de la séance (régularité incluse) qui s'AJOUTE à l'XP cumulée
    const sessXp = sessionXp(session, bw, regularityMultiplier(history));
    const afterTotalXp = beforeTotal + sessXp;
    setLifetimePeak((p) => Math.max(p, Math.round(afterTotalXp)));
    const afterLevel = levelFromLifetime(afterTotalXp).level;
    // Montées de rang : uniquement via les défis (la séance peut valider des exercices d'un défi en cours).
    const after = rankStateFrom(newLifts, newHistory);
    const rankUps = [];
    if (after.g.tierIdx != null && (rankData.g.tierIdx == null || after.g.tierIdx > rankData.g.tierIdx))
      rankUps.push({ muscle: "Rang global", tier: TIERS[after.g.tierIdx], tierIdx: after.g.tierIdx });
    MUSCLES.forEach((m) => {
      const b = muscleScores[m.key] || 0, a2 = after.muscleScores[m.key] || 0;
      if (a2 > 0 && (b === 0 || scoreToRank(a2).tierIdx > scoreToRank(b).tierIdx))
        rankUps.push({ muscle: m.label, tier: scoreToRank(a2).tier, tierIdx: scoreToRank(a2).tierIdx });
    });
    const afterOverall = after.score;
    const exos = session.exercises.map((se) => {
      const ex = EX_BY_KEY[se.key]; if (!ex || ex.custom) return null; // exo perso : pas de progression de rang
      const sessBest = bestPerfOf(ex, se.sets, bw);
      if (!sessBest) return null;
      return { key: se.key, before: before1RM[se.key] || 0, after: newLifts[se.key]?.best1RM || 0, sessBest };
    }).filter(Boolean);
    setCelebration({ xp: Math.round(sessXp), beforeTotal, afterTotal: afterTotalXp,
      levelUp: afterLevel > beforeLevel ? afterLevel : null, beforeLevel, afterLevel,
      beforeOverall, afterOverall, exos, rankUps, bw, gymName: session.gymName, durationSec: session.durationSec });
  };

  const addCardio = (entry) => { setCardio((prev) => [{ ...entry, id: uid(), date: new Date().toISOString() }, ...prev].slice(0, 200)); flash(`Cardio enregistré · ${entry.kcal} kcal ✓`); };

  const importBackup = (raw) => {
    const data = sanitizeJson(raw);
    if (!isPlainObj(data)) { flash("Fichier invalide"); return; }
    if (isPlainObj(data.profile)) { const p = { ...data.profile }; if (p.customBg != null && !safeDataImg(p.customBg)) p.customBg = null; if (p.avatar != null && !safeDataImg(p.avatar)) p.avatar = null; setProfile(p); setOnboarded(true); }
    if (isPlainObj(data.best_lifts)) setLifts(data.best_lifts);
    if (isPlainObj(data.prs)) setPrs(data.prs);
    if (Array.isArray(data.routines)) setRoutines(data.routines.filter(isPlainObj).map((r) => ({ ...r, ytId: safeYtId(r.ytId) || undefined, exercises: Array.isArray(r.exercises) ? r.exercises.filter(isPlainObj) : [] })));
    if (Array.isArray(data.sessions)) setHistory(data.sessions.filter((s) => isPlainObj(s) && Array.isArray(s.exercises)).slice(0, 5000));
    if (Array.isArray(data.cardio)) setCardio(data.cardio.filter(isPlainObj));
    if (isPlainObj(data.xp)) setXpRaw(data.xp);
    if (Array.isArray(data.custom_exercises)) {
      const next = [...customEx];
      data.custom_exercises.filter((c) => isPlainObj(c) && typeof c.key === "string").forEach((c) => { if (!next.some((x) => x.key === c.key)) next.push({ ...c, id: c.key }); });
      setCustomEx(next); installCustomExercises(next);
    }
    flash("Sauvegarde importée ✓");
  };
  const importHevy = (sessions) => {
    sessions.forEach((s) => grantXp(s.exercises));
    setHistory((prev) => [...sessions, ...prev].slice(0, 5000));
    setLifts((prev) => { const next = { ...prev };
      sessions.forEach((s) => s.exercises.forEach((se) => { const ex = EX_BY_KEY[se.key]; if (!ex) return;
        const best = bestPerfOf(ex, se.sets, bw);
        if (best > 0) { const rec = next[ex.key] || { history: [] }; next[ex.key] = { best1RM: Math.max(best, rec.best1RM || 0), history: rec.history || [] }; } }));
      return next; });
    flash(`${sessions.length} séances importées depuis Hevy ✓`); goTo("journal", "historique");
  };
  const importRoutine = (r) => {
    if (!isPlainObj(r) || !Array.isArray(r.exercises)) { flash("Fichier de séance invalide"); return; }
    const clean = { ...r, name: String(r.name || "Séance importée").slice(0, 80), ytId: safeYtId(r.ytId) || undefined,
      exercises: r.exercises.filter((e) => isPlainObj(e) && typeof e.key === "string").slice(0, 100) };
    setRoutines((prev) => [...prev, { ...clean, id: uid() }]); flash("Séance importée ✓"); setTab("seances");
  };

  // -------- écran de lancement (animation) --------
  if (showSplash) return <SplashScreen onDone={() => setShowSplash(false)} />;

  // -------- 1er lancement : compte d'abord, puis questions seulement si nécessaire --------
  // Compte connecté mais consentement RGPD absent : on demande avant toute synchro.
  if (account && !consentOk) return <ConsentGate account={account} setAccount={setAccount} />;

  if (!onboarded || !profile) {
    if (authState === "checking") return <FullLoader text="Chargement…" />;
    if (account && syncStatus === "error") return <FullLoader text="Impossible de récupérer tes données (connexion ?)" onRetry={() => setSyncRetry((n) => n + 1)} onSkip={() => setSyncStatus("done")} />;
    if (account && syncStatus !== "done") return <FullLoader text="Récupération de tes données…" />;
    if (authState === "ready" && !account && welcomeChoice !== "local")
      return <Welcome onLocal={() => { setWelcomeChoice("local"); store.set("apex_welcome_choice", "local"); }} />;
    return (
      <Suspense fallback={<FullLoader text="Chargement…" />}>
        <Onboarding account={account} onDone={(p) => { setProfile(p); setOnboarded(true); }} onImportHevy={(sessions) => importHevy(sessions)} />
      </Suspense>
    );
  }

  if (needPseudo && account && onboarded && profile) return (
    <PseudoGate account={account} initial={profile.pseudo}
      onDone={(p) => { setProfile((pr) => ({ ...pr, pseudo: p, publicPseudo: p, shareStats: pr?.shareStats === true })); setNeedPseudo(false); }} />
  );

  const rk = scoreToRank(overall);
  const unranked = !(overall > 0); // aucune perf enregistrée : on ne sait pas encore où te placer
  // progression vers le prochain palier de rang (chaque rang = 3 paliers)
  const rankProg = ((rk.within * 3) % 1 + 1) % 1;

  return (
    <div style={safeDataImg(profile?.customBg) ? {
      ...S.app,
      backgroundImage: `linear-gradient(rgba(13,16,21,0.45), rgba(13,16,21,0.62)), url("${safeDataImg(profile.customBg) || ""}")`,
      backgroundSize: "cover", backgroundPosition: "center center", backgroundAttachment: "fixed", backgroundRepeat: "no-repeat",
    } : S.app}>
      <RankCtx.Provider value={rankCtxValue}>
      <ExoCtx.Provider value={{ lifts, prs, bw, exStats, exVariants, setExVariant, openExEditor, editCustomEx, archiveCustomEx, saveCustomEx, customEx }}>
      <style>{KEYFRAMES}</style>
      <Toast msg={toast} />
      <header style={S.header}>
        {/* gauche : rang général + progression vers le prochain rang + barre d'XP */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 0 }}>
          <div style={{ animation: "float 4s ease-in-out infinite", flexShrink: 0 }}>
            <RankBadge score={overall} size={42} locked={unranked} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
              <span style={{ fontWeight: 800, fontSize: 15, color: unranked ? "var(--muted-2,#8a92a0)" : rk.tier.glow, lineHeight: 1.1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {unranked ? "Non classé" : `${rk.tier.label} ${rk.sub}`}
              </span>
              <span style={{ fontSize: 11, opacity: 0.7, flexShrink: 0, whiteSpace: "nowrap" }}>Niv. <b style={{ color: "#ffb55c" }}>{levelInfo.level}</b></span>
            </div>
            {/* barre : progression vers le prochain rang */}
            <div title="Progression vers le prochain rang" style={{ height: 5, background: "var(--track,#1b1f27)", borderRadius: 99, overflow: "hidden", marginTop: 4 }}>
              <div style={{ width: `${unranked ? 0 : Math.round(rankProg * 100)}%`, height: "100%", background: `linear-gradient(90deg, ${rk.tier.glow}aa, ${rk.tier.glow})`, borderRadius: 99, transition: "width .5s cubic-bezier(.2,.8,.2,1)" }} />
            </div>
            {/* barre : XP du niveau */}
            <div title={`XP : ${Math.round(levelInfo.into)} / ${levelInfo.need}`} style={{ height: 5, background: "var(--track,#1b1f27)", borderRadius: 99, overflow: "hidden", marginTop: 3 }}>
              <div style={{ width: `${Math.round(levelInfo.pct * 100)}%`, height: "100%", background: "linear-gradient(90deg, #ffb55caa, #ffb55c)", borderRadius: 99, transition: "width .5s cubic-bezier(.2,.8,.2,1)" }} />
            </div>
          </div>
        </div>
        {/* droite : marque + pseudo */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0, marginLeft: 12 }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <button type="button" aria-label="Retour à l'accueil" title="Accueil"
                    onClick={() => { setExoDetail(null); setLiveOpen(false); setTab("accueil"); try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch {} }}
                    style={{ ...S.logo, background: "none", border: "none", padding: 0, margin: 0, color: "inherit", cursor: "pointer", fontFamily: "inherit", lineHeight: 1.15 }}>
              <ApexWordmark height={24} />
            </button>
            <span style={{ ...S.tagline, opacity: 0.5 }}>{profile.pseudo || "athlète"}</span>
          </div>
          <ProfilePic profile={profile} size={36} title="Mon profil"
                      onClick={() => { setExoDetail(null); goTo("profil"); try { window.scrollTo({ top: 0 }); } catch {} }} />
        </div>
      </header>

      {live && !liveOpen && (
        <button onClick={() => setLiveOpen(true)} style={S.resumeBar}>
          <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
            <span style={{ fontSize: 16 }}>▶︎</span>
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>Reprendre la séance « {live.routine?.name || "Séance"} »</span>
          </span>
          <span style={{ fontSize: 11, opacity: 0.85, flexShrink: 0, fontWeight: 700 }}>EN COURS</span>
        </button>
      )}

      <main style={S.main}>
        <Suspense fallback={<div style={{ padding: 40, textAlign: "center", opacity: 0.5 }}>Chargement…</div>}>
        {tab === "accueil" && <Home profile={profile} overall={overall} muscleScores={muscleScores} levelInfo={levelInfo} totalXp={totalXp} xpNow={xpNow}
          history={history} prs={prs} lifts={lifts} bw={bw} loggedCount={loggedCount} routines={routines}
          onStart={(r) => setPendingStart(r)} goTo={goTo} anomalies={anomalies} onGoToSession={goToSession} goals={goals} onOpenExo={setExoDetail} />}
        {tab === "seances" && (editingRoutine
          ? <RoutineEditor routine={editingRoutine} onSave={saveRoutine} onCancel={() => setEditingRoutine(null)} exPhotos={exPhotos} onSetPhoto={setExPhoto} />
          : <SeancesHub sub={seancesSub} setSub={setSeancesSub} routines={routines} history={history} onImportYt={importRoutine}
              onNew={() => setEditingRoutine({ id: uid(), name: "", exercises: [] })} onEdit={setEditingRoutine} onDelete={deleteRoutine}
              onStart={(r) => setPendingStart(r)} onExport={(r) => exportRoutine(r, flash)} onAddPreset={addPreset}
              cardio={cardio} bw={bw} onAddCardio={addCardio} onClearCardio={() => setCardio([])} />)}
        {tab === "exos" && <ExosHub sub={exosSub} setSub={setExosSub} onOpen={setExoDetail}
          exoProps={{ lifts, prs, bw, exoCount, exPhotos, onSetPhoto: setExPhoto, tierFilter: exoTierFilter, setTierFilter: setExoTierFilter, exVariants }}
          bestProps={{ lifts, bw, muscleScores, exStats, history }} />}
        {tab === "nutrition" && <Nutrition profile={profile} setProfile={setProfile} foodLog={foodLog} setFoodLog={setFoodLog}
          myFoods={myFoods} setMyFoods={setMyFoods} cardio={cardio} onAddCardio={addCardio} />}
        {tab === "amis" && <FriendsHub account={account} profile={profile} setProfile={setProfile} myStats={myStats} flash={flash} goTo={goTo}
          sub={amisSub} setSub={setAmisSub} onCounts={setSocialCount} />}
        {tab === "journal" && <Journal sub={journalSub} setSub={setJournalSub} history={history} cardio={cardio} bw={bw} profile={profile}
          lifts={lifts} prs={prs} gyms={gyms} anomalies={anomalies} onGoToSession={goToSession} flash={flash} stagnation={stagnation} onOpenExo={setExoDetail}
          focusSessionId={focusSessionId} onFocusHandled={() => setFocusSessionId(null)}
          dataTabProps={{ onClearHistory: () => setHistory([]), onDeleteSession: deleteSession, onUpdateSession: updateSession, onAnomalyOk: confirmAnomaly }} />}
        {tab === "profil" && <ProfilHub sub={profilSub} setSub={setProfilSub} profile={profile} setProfile={setProfile}
          muscleScores={muscleScores} bw={bw} overall={overall} levelInfo={levelInfo} flash={flash} history={history} prs={prs} lifts={lifts}
          account={account} setAccount={setAccount} onResetOnboarding={() => { setOnboarded(false); }}
          dataTabProps={{ profile, routines, lifts, prs, history, cardio, xp: xpRaw, customEx, onImportBackup: importBackup, onImportHevy: importHevy, onImportRoutine: importRoutine, flash,
            onClearHistory: () => setHistory([]), onDeleteSession: deleteSession, onUpdateSession: updateSession, onAnomalyOk: confirmAnomaly, gyms }} />}
        </Suspense>
      </main>

      <BottomNav tab={tab} setTab={setTab} alerts={anomalyCount} social={socialCount} />

      {exoDetail && <ExoDetail exKey={exoDetail} history={history} lifts={lifts} prs={prs} bw={bw} exStats={exStats} anomalies={anomalies}
        goals={goals} onAddGoal={addGoal} onRemoveGoal={removeGoal} stagnation={stagnation}
        setBestLift={setBestLift} setPR={setPR} progressionFor={progressionFor} weightHistoryFor={weightHistoryFor}
        exPhotos={exPhotos} onSetPhoto={setExPhoto} onGoToSession={goToSession} onClose={() => setExoDetail(null)} flash={flash} />}
      {pendingAnomaly && <AnomalyModal session={pendingAnomaly.session} issues={pendingAnomaly.issues} history={history}
        onSave={(fixed) => completeSession(fixed, true)} />}
      {pendingStart && <GymPicker gyms={gyms} routineName={pendingStart.name}
        onCancel={() => setPendingStart(null)}
        onPick={(gym) => {
          setGyms((p) => p.map((x) => x.id === gym.id ? { ...x, lastUsed: Date.now() } : x));
          setLive({ routine: pendingStart, data: null, startedAt: Date.now(), pinned: {}, gym: { id: gym.id, name: gym.name } });
          setLiveOpen(true); setPendingStart(null);
        }}
        onAdd={(name) => addGym(name)} />}
      <Suspense fallback={null}>{live && liveOpen && <SessionLogger session={live} onChange={(patch) => setLive((c) => c ? { ...c, ...patch } : c)} lastSessionSets={lastSessionSets} prs={prs} muscleScores={muscleScores} stagnation={stagnation} gyms={gyms} onAddGym={addGym} exPhotos={exPhotos} onSetPhoto={setExPhoto} exVids={exVids} onSetVid={setExVid} onFinish={completeSession} onCancel={() => { setLive(null); setLiveOpen(false); }} onMinimize={() => setLiveOpen(false)} />}</Suspense>
      <Suspense fallback={null}>{pendingFinish && <RoutineUpdateModal pending={pendingFinish} onKeep={() => finalizeSession(pendingFinish.session, false)} onUpdate={() => finalizeSession(pendingFinish.session, true)} />}</Suspense>
      {rankView && (
        <RankDetailModal
          tierIdx={rankView.tierIdx} muscleKey={rankView.muscleKey}
          onClose={() => setRankView(null)}
          onNav={(i) => setRankView((v) => ({ ...v, tierIdx: Math.max(0, Math.min(TIERS.length - 1, i)) }))}
          unlockedIdx={unlockedIdx} rankDates={rankHist.dates}
          muscleScores={muscleScores} overall={overall} lifts={lifts} bw={bw} profile={profile} flash={flash} />
      )}
      {rankPage && (
        <RankProgressPage g={rankData.g} score={rankData.score} RankBadge={RankBadge} targetFor={targetForTier}
          onBack={() => setRankPage(false)} onOpenExo={(k) => { setRankPage(false); setExoDetail(k); }} onShowExos={showExosOfTier} />
      )}
      <Suspense fallback={null}>{celebration && <Celebration data={celebration} onClose={() => { setCelebration(null); goTo("journal", "historique"); }} />}</Suspense>
      <footer style={S.footer}>Données sur ton appareil. Pense à exporter une sauvegarde (Profil › Réglages).</footer>
      {exEditor && <CustomExerciseSheet initial={exEditor.initial} profile={profile} account={account} flash={flash}
        onSave={saveCustomEx} onClose={() => setExEditor(null)}
        onUseExisting={(key) => { const cb = exEditor.onCreated; setExEditor(null); if (cb) cb(key); else setExoDetail(key); }} />}
      </ExoCtx.Provider>
      </RankCtx.Provider>
    </div>
  );
}
