// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { useContext } from "react";
import { ExoCtx } from "../components/widgets.jsx";
import { BAD_KEYS, YT_ID_RE, isPlainObj, safeYtId, sanitizeJson } from "../lib/security.js";
import { getSupabase } from "../lib/supabase.js";

/* --------------------------- MUSCLES ---------------------------------- */
export const MUSCLES = [
  { key: "pecs", label: "Pectoraux" }, { key: "dos", label: "Dos" },
  { key: "epaules", label: "Épaules" }, { key: "biceps", label: "Biceps" },
  { key: "triceps", label: "Triceps" }, { key: "quads", label: "Quadriceps" },
  { key: "ischios", label: "Ischios" }, { key: "fessiers", label: "Fessiers" },
  { key: "abdos", label: "Abdominaux" }, { key: "mollets", label: "Mollets" },
];
export const muscleLabel = (k) => MUSCLES.find((m) => m.key === k)?.label || k;

/* ------------------- ZONES MUSCULAIRES PRÉCISES ------------------------ */
/* Les zones détaillées sont dans la base (colonne exercises.zone). */
/* Repli générique par muscle si l'exercice n'a pas de zone détaillée. */
const ZONE_FALLBACK = {
  pecs: "Grand pectoral", dos: "Grand dorsal · trapèzes · rhomboïdes",
  epaules: "Deltoïdes (antérieur / moyen / postérieur)", biceps: "Biceps brachial · brachial antérieur",
  triceps: "Triceps (chef long / latéral / médial)", quads: "Quadriceps (vastes · droit fémoral)",
  ischios: "Ischio-jambiers (biceps fémoral · semi-tendineux)", fessiers: "Grand / moyen fessiers",
  abdos: "Grand droit · obliques · transverse", mollets: "Gastrocnémiens · soléaire",
};
export const zoneOf = (exKey) => EX_BY_KEY[exKey]?.zone || ZONE_FALLBACK[EX_BY_KEY[exKey]?.primary] || null;

/* ---------------------- HELPERS VIDÉO YOUTUBE ------------------------- */
// Extrait l'ID vidéo depuis n'importe quel format d'URL YouTube (watch, youtu.be, shorts, embed).
export function parseYtId(url) {
  if (!url) return null;
  const s = String(url).trim();
  if (s.length > 500) return null;
  if (YT_ID_RE.test(s)) return s; // ID brut
  const m = s.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}
export const ytEmbed = (id) => `https://www.youtube-nocookie.com/embed/${safeYtId(id) || ""}?rel=0&modestbranding=1`;
export const ytWatch = (id) => `https://www.youtube.com/watch?v=${safeYtId(id) || ""}`;

/* -------------------------- EXERCISES --------------------------------- */
/* eliteRatio RELEVÉ (rangs plus durs) : la barre du sommet (Challenger) est
   maintenant un niveau de compétiteur confirmé. yt = recherche YouTube. */
export const yt = (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q + " technique musculation")}`;
// Lecteur YouTube intégrable (résultats de recherche) pour regarder sans quitter l'app
/* Les exercices ne sont plus dans le code : ils viennent de la table Supabase
   « exercises » (rangée par groupe musculaire, voir supabase/exercises.sql).
   Ordre de chargement :
     1) copie locale (localStorage) -> l'appli s'ouvre instantanément, même hors-ligne ;
     2) Supabase en arrière-plan -> la copie locale est mise à jour (visible au prochain lancement) ;
     3) secours : /exercices.json (même format, mis en cache par le service worker).
   EXERCISES / EX_BY_KEY / ALIAS_INDEX restent des objets uniques remplis sur place,
   donc tout le reste du code les utilise comme avant. */
export const EXERCISES = [];
export const EX_BY_KEY = {};
const ALIAS_INDEX = {};
const EXDB_CACHE_KEY = "apex_exdb_v1";
const EX_KEY_RE = /^[A-Za-z0-9_À-ſ-]{1,64}$/;
const MUSCLE_KEYS = new Set(MUSCLES.map((m) => m.key));
const strOr = (v, d = null, max = 300) => (typeof v === "string" && v.trim() ? v.slice(0, max) : d);
const strList = (v, max = 60) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x).slice(0, max).map((x) => x.slice(0, 300)) : []);
export const LOAD_TYPES = {
  libre:   { label: "Poids libre", short: "Libre", color: "#2563eb" },
  machine: { label: "Machine", short: "Machine", color: "#ea580c" },
  poulie:  { label: "Poulie", short: "Poulie", color: "#7c3aed" },
  pdc:     { label: "Poids du corps", short: "PDC", color: "#16a34a" },
  autre:   { label: "Autre", short: "Autre", color: "#64748b" },
};
/* Variante choisie par l'utilisateur pour chaque exercice ({ exKey: "machine" }).
   Rempli par AppMain à chaque rendu depuis apex_exvariants. */
const VARIANT_CHOICE = {};
export const syncVariantChoice = (m) => { Object.keys(VARIANT_CHOICE).forEach((k) => delete VARIANT_CHOICE[k]); Object.assign(VARIANT_CHOICE, m || {}); };
export const exVariantOf = (ex) => { const c = VARIANT_CHOICE[ex?.key]; return ex?.variants && ex.variants[c] ? c : ex?.loadType; };
export const exAllowedTypes = (ex) => (ex?.variants ? Object.keys(ex.variants) : ex?.loadType ? [ex.loadType] : []);
/* Niveau Challenger (× poids de corps) de la variante choisie. */
export const exEliteRatio = (ex) => { const c = VARIANT_CHOICE[ex?.key]; return (ex?.variants && ex.variants[c]) || ex.eliteRatio; };
export const LoadTag = ({ ex }) => {
  const t = LOAD_TYPES[exVariantOf(ex)]; if (!t) return null;
  return <span style={{ display: "inline-block", fontSize: 10, fontWeight: 800, padding: "1px 6px", borderRadius: 6, marginRight: 5, verticalAlign: 1,
    color: t.color, background: `color-mix(in srgb, ${t.color} 13%, transparent)` }}>{t.short}</span>;
};
/* Sélecteur « Poids libre / Machine / Poulie / Poids du corps » : seules les variantes possibles
   pour cet exercice sont proposées (la presse à cuisses n'en a qu'une : rien à choisir). */
export function VariantPicker({ ex, compact = false }) {
  const ctx = useContext(ExoCtx);
  if (!ex?.variants || !ctx?.setExVariant) return null;
  const cur = exVariantOf(ex);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: compact ? 5 : 8 }} onClick={(e) => e.stopPropagation()}>
      {!compact && <span style={{ fontSize: 11.5, opacity: 0.6, alignSelf: "center", marginRight: 2 }}>Fait sur :</span>}
      {exAllowedTypes(ex).map((t) => {
        const on = t === cur, lt = LOAD_TYPES[t];
        return (
          <button key={t} type="button" onClick={() => ctx.setExVariant(ex.key, t)}
            style={{ fontSize: compact ? 11 : 12, fontWeight: 800, padding: compact ? "3px 8px" : "5px 10px", borderRadius: 20, cursor: "pointer",
                     border: `1.5px solid ${on ? lt.color : "color-mix(in srgb, var(--muted-2,#8a92a0) 35%, transparent)"}`,
                     background: on ? `color-mix(in srgb, ${lt.color} 15%, transparent)` : "transparent", color: on ? lt.color : "var(--muted-2,#8a92a0)" }}>
            {lt.label}
          </button>
        );
      })}
    </div>
  );
}
/* Ligne de la base -> objet exercice utilisé par l'appli (valeurs vérifiées). */
function rowToExercise(r) {
  if (!isPlainObj(r) || !EX_KEY_RE.test(r.key || "") || BAD_KEYS.has(r.key) || !MUSCLE_KEYS.has(r.muscle)) return null;
  const name = strOr(r.name, null, 120); if (!name) return null;
  const isTime = r.is_time === true;
  const eliteRatio = Number(r.elite_ratio), eliteSeconds = Number(r.elite_seconds);
  if (isTime ? !(eliteSeconds > 0) : !(eliteRatio > 0)) return null;
  const muscles = {};
  if (isPlainObj(r.muscles)) Object.entries(r.muscles).forEach(([k, w]) => { if (MUSCLE_KEYS.has(k) && Number(w) > 0) muscles[k] = Number(w); });
  if (!Object.keys(muscles).length) muscles[r.muscle] = 1;
  const aliases = strList(r.aliases).map((a) => a.toLowerCase());
  const ex = {
    key: r.key, name, icon: strOr(r.icon, "●", 4), primary: r.muscle,
    eliteRatio: eliteRatio > 0 ? eliteRatio : undefined, bw: r.bodyweight === true, perHand: r.per_hand === true,
    muscles, yt: yt(strOr(r.yt_query, name, 200)),
    aliases: aliases.length ? aliases : [name.toLowerCase()],
    tips: strList(r.tips, 12),
    zone: strOr(r.zone, null, 300),
  };
  if (isTime) { ex.isTime = true; ex.eliteSeconds = eliteSeconds; }
  if (r.extended === true) ex.extra = true;
  // Type de charge : poids libre / machine / poulie / poids du corps
  ex.loadType = LOAD_TYPES[r.load_type] ? r.load_type : (r.bodyweight === true ? "pdc" : null);
  // Variantes possibles (ex. curl pupitre : libre / machine / poulie) avec leur niveau Challenger
  if (isPlainObj(r.variants)) {
    const v = {}; Object.entries(r.variants).forEach(([t, x]) => { if (LOAD_TYPES[t] && Number(x) > 0) v[t] = Number(x); });
    if (Object.keys(v).length > 1) ex.variants = v;
  }
  const eq = strOr(r.equipment, null, 60); if (eq) ex.equipment = eq;
  if (!ex.tips.length && ex.extra) ex.tips = ["Exercice de la base étendue — ajuste la charge et progresse régulièrement."];
  return ex;
}
/* Remplit EXERCISES / EX_BY_KEY / ALIAS_INDEX à partir des lignes de la base. Renvoie le nb d'exos. */
function installExercises(rows) {
  const list = [], seen = new Set();
  (Array.isArray(rows) ? rows : [])
    .slice().sort((x, y) => (Number(x?.sort_order) || 0) - (Number(y?.sort_order) || 0))
    .forEach((r) => { const ex = rowToExercise(r); if (ex && !seen.has(ex.key)) { seen.add(ex.key); list.push(ex); } });
  if (!list.length) return 0;
  EXERCISES.length = 0; list.forEach((e) => EXERCISES.push(e));
  Object.keys(EX_BY_KEY).forEach((k) => delete EX_BY_KEY[k]);
  Object.keys(ALIAS_INDEX).forEach((k) => delete ALIAS_INDEX[k]);
  EXERCISES.forEach((e) => { EX_BY_KEY[e.key] = e; });
  EXERCISES.forEach((e) => { ALIAS_INDEX[e.name.toLowerCase()] = e.key; (e.aliases || []).forEach((al) => (ALIAS_INDEX[al] = e.key)); });
  const n = EXERCISES.length;
  installCustomExercises(_customList, true); // les exos perso restent après un rechargement de la base
  return n;
}

/* ----------------------- EXERCICES PERSONNELS --------------------------
   Créés par l'utilisateur (apex_customex, synchronisés avec le compte).
   - Ils sont dans EXERCISES / EX_BY_KEY (séances, historique, records, XP…)
     avec custom: true, mais ne sont JAMAIS classés (pas de rang, pas de
     classement entre amis) : rankTop() renvoie 0 pour eux.
   - Pour être classé, l'exo est proposé à l'admin. S'il est validé, l'admin
     l'ajoute à la table « exercises » AVEC LA MÊME CLÉ : la version officielle
     (avec son niveau Challenger) remplace alors l'exo perso, et l'historique
     de l'utilisateur devient classé automatiquement. */
export const CUSTOM_PREFIX = "perso_";
export const CUSTOM_KEY_RE = /^perso_[a-z0-9]{6,24}$/;
let _customList = [];
const LOAD_ICONS = { libre: "🏋️", machine: "⚙️", poulie: "🪢", pdc: "🤸", autre: "●" };
// Répartition du travail : muscle principal 70 %, le reste partagé entre les secondaires.
export function customMuscles(primary, secondary = []) {
  const sec = [...new Set(secondary)].filter((m) => MUSCLE_KEYS.has(m) && m !== primary).slice(0, 4);
  if (!sec.length) return { [primary]: 1 };
  const each = Math.round((0.3 / sec.length) * 100) / 100;
  return { [primary]: 0.7, ...Object.fromEntries(sec.map((m) => [m, each])) };
}
/* Fiche enregistrée -> objet exercice (valeurs vérifiées). null si invalide. */
export function customToExercise(c) {
  if (!isPlainObj(c) || c.deleted || !CUSTOM_KEY_RE.test(c.key || "") || !MUSCLE_KEYS.has(c.muscle)) return null;
  const name = strOr(c.name, null, 80); if (!name) return null;
  const loadType = LOAD_TYPES[c.loadType] ? c.loadType : "autre";
  const ex = {
    key: c.key, name: name.trim(), icon: LOAD_ICONS[loadType], primary: c.muscle,
    muscles: customMuscles(c.muscle, strList(c.secondary, 4)),
    bw: loadType === "pdc", perHand: loadType === "libre" && c.perHand === true,
    loadType, custom: true, archived: c.archived === true,
    yt: yt(name), aliases: [name.trim().toLowerCase()],
    tips: strOr(c.notes, "", 1000).split("\n").map((t) => t.trim()).filter(Boolean).slice(0, 8),
    zone: null,
  };
  if (c.isTime === true) ex.isTime = true;
  const eq = strOr(c.equipment, null, 60); if (eq) ex.equipment = eq;
  return ex;
}
/* Ajoute les exos perso au catalogue (en tête de liste). Les exos archivés restent
   dans EX_BY_KEY (l'historique les affiche) mais ne sont plus proposés.
   Un exo perso validé (même clé présente dans la base officielle) est ignoré. */
export function installCustomExercises(list, force = false) {
  if (!force && list === _customList) return;
  _customList = Array.isArray(list) ? list : [];
  for (let i = EXERCISES.length - 1; i >= 0; i--) if (EXERCISES[i].custom) EXERCISES.splice(i, 1);
  Object.keys(EX_BY_KEY).forEach((k) => { if (EX_BY_KEY[k].custom) delete EX_BY_KEY[k]; });
  const add = [];
  _customList.forEach((c) => {
    const ex = customToExercise(c);
    if (!ex || EX_BY_KEY[ex.key]) return;
    EX_BY_KEY[ex.key] = ex;
    if (!ex.archived) add.push(ex);
  });
  EXERCISES.unshift(...add);
}
export const isCustomEx = (exOrKey) => !!(typeof exOrKey === "string" ? EX_BY_KEY[exOrKey]?.custom : exOrKey?.custom);
const EXDB_COLS = "key,muscle,name,icon,elite_ratio,bodyweight,per_hand,muscles,equipment,aliases,tips,yt_query,is_time,elite_seconds,extended,zone,sort_order";
const EXDB_COLS_V2 = EXDB_COLS + ",load_type,variants"; // colonnes ajoutées par supabase/exercises.sql (sections 4 et 5)
async function fetchExercisesFromSupabase() {
  const sb = await getSupabase(); if (!sb) return null;
  const rows = [];
  let cols = EXDB_COLS_V2;
  for (let from = 0; from < 20000; from += 1000) {   // Supabase renvoie 1000 lignes max par requête
    let { data, error } = await sb.from("exercises").select(cols).eq("active", true)
      .order("sort_order", { ascending: true }).range(from, from + 999);
    if (error && cols === EXDB_COLS_V2 && from === 0) { // base pas encore mise à jour : sans load_type
      cols = EXDB_COLS;
      ({ data, error } = await sb.from("exercises").select(cols).eq("active", true).order("sort_order", { ascending: true }).range(from, from + 999));
    }
    if (error) { console.warn("APEX exercices (Supabase) :", error.message); return null; }
    rows.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return rows.length ? rows : null;
}
async function fetchExercisesFallback() {
  try {
    const res = await fetch("/exercices.json", { cache: "no-cache" });
    if (!res.ok) return null;
    const rows = sanitizeJson(await res.json());
    return Array.isArray(rows) && rows.length ? rows : null;
  } catch { return null; }
}
/* Copie locale au démarrage (synchrone). */
(function loadCachedExercises() {
  try {
    const raw = typeof localStorage !== "undefined" && localStorage.getItem(EXDB_CACHE_KEY);
    if (raw) installExercises(sanitizeJson(JSON.parse(raw))?.rows);
  } catch {}
})();
/* Télécharge la dernière version de la base. Si l'appli tourne déjà avec une copie,
   on ne la remplace pas en cours d'utilisation (évite tout saut d'affichage) : la
   nouvelle version est enregistrée et sera utilisée au prochain lancement. */
let _exRefresh = null;
export function refreshExercises() {
  if (_exRefresh) return _exRefresh;
  _exRefresh = (async () => {
    const fromDb = await fetchExercisesFromSupabase();
    const rows = fromDb || (EXERCISES.length ? null : await fetchExercisesFallback());
    if (!rows) return false;
    if (!EXERCISES.length && !installExercises(rows)) return false;
    if (fromDb) { try { localStorage.setItem(EXDB_CACHE_KEY, JSON.stringify({ at: Date.now(), rows })); } catch {} }
    return true;
  })().finally(() => { setTimeout(() => { _exRefresh = null; }, 0); });
  return _exRefresh;
}

export function matchExercise(hevyName) {
  if (!hevyName) return null;
  const n = hevyName.toLowerCase().trim().replace(/\s+/g, " ");
  if (ALIAS_INDEX[n]) return ALIAS_INDEX[n];
  for (const [alias, key] of Object.entries(ALIAS_INDEX)) { if (n.includes(alias) || alias.includes(n)) return key; }
  return null;
}
