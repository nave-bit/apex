// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { useContext, useState, useMemo } from "react";
import { RankSummary } from "../ranks/RankProgressPage.jsx";
import { rankImg, rankImgFilter } from "../assets/rankImages.js";
import { Seg } from "../components/Nav.jsx";
import { ExoThumb } from "../components/ui.jsx";
import { CustomTag, ExoCtx, ExoPR, ExoRankBar } from "../components/widgets.jsx";
import { EXERCISES, LOAD_TYPES, LoadTag, MUSCLES, exAllowedTypes, matchExercise, muscleLabel } from "../data/exercises.jsx";
import { TIERS, scoreToRank } from "../data/tiers.js";
import { fmt1RM, perfToScore, rankProgress, setPerf } from "../lib/helpers.jsx";
import { RankBadge, RankCtx, UnrankedBadge } from "../ranks/RankBadge.jsx";
import { Callisthenie, Cardio } from "./Cardio.jsx";
import { Seances } from "./Seances.jsx";
import { S } from "../styles.js";

/* --------------------------- SÉANCES (hub) --------------------------- */
export function SeancesHub({ sub, setSub, routines, history, onNew, onEdit, onDelete, onStart, onExport, onAddPreset, onImportYt, cardio, bw, onAddCardio, onClearCardio }) {
  const subs = [["base","Musculation"],["cardio","Cardio"],["callisthenie","Callisthénie"]];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
      <Seg items={subs} value={sub} onChange={setSub} />
      {sub === "base" && <Seances routines={routines} history={history} onNew={onNew} onEdit={onEdit} onDelete={onDelete} onStart={onStart} onExport={onExport} onAddPreset={onAddPreset} onImportYt={onImportYt} />}
      {sub === "cardio" && <Cardio cardio={cardio} bw={bw} onAdd={onAddCardio} onClear={onClearCardio} />}
      {sub === "callisthenie" && <Callisthenie />}
    </div>
  );
}

/* ----------------------------- RANGS --------------------------------- */
export function RanksTab({ muscleScores, bw }) {
  const ctx = useContext(RankCtx);
  const unlockedIdx = ctx ? ctx.unlockedIdx : -1;
  const rankDates = ctx ? ctx.rankDates : {};
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16 }}>
      <section style={{ ...S.card, background: "color-mix(in srgb, #22c55e 8%, var(--card,#141921))", borderColor: "color-mix(in srgb, #22c55e 35%, transparent)" }}>
        <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>
          ⚖️ Tes rangs dépendent de ta <b>force relative à ton poids de corps</b>, actuellement réglé sur <b>{bw} kg</b>.
          Si ce poids est faux, tes rangs seront faussés. Corrige-le dans <b>Profil → Paramètres</b> ou <b>Mesures</b>.
        </div>
      </section>
      <section style={S.card}>
        <div style={S.cardTitle}>Les {TIERS.length} rangs à gravir</div>
        <div style={{ fontSize: 12.5, opacity: 0.6, marginTop: 4, lineHeight: 1.5 }}>On commence en Bronze et on monte un rang à la fois : pour obtenir un rang global, il faut un certain nombre d'exercices à ce niveau (ex. 15 exercices niveau Diamant pour être Diamant). Les paliers 1 → 3 montrent ta progression vers le rang suivant.</div>
        <div style={{ fontSize: 12, opacity: 0.65, marginTop: 8 }}>
          🏅 <b>{Math.max(0, unlockedIdx + 1)}/{TIERS.length}</b> rangs débloqués · touche un emblème pour voir sa fiche.
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginTop: 12 }}>
          {[...TIERS].reverse().map((tr, i) => {
            const idx = TIERS.length - 1 - i;
            const sampleScore = (idx + 0.5) / TIERS.length;
            const locked = idx > unlockedIdx;
            return (
              <div key={tr.key} onClick={() => ctx && ctx.openRank(idx, null)}
                   style={{ background: "var(--inner,#10151d)", border: `1px solid ${locked ? "var(--card-border,#1f2530)" : tr.color + "66"}`,
                            borderRadius: 12, padding: "10px 6px 8px", textAlign: "center", cursor: "pointer",
                            transition: ".15s", position: "relative" }}>
                <div style={{ display: "flex", justifyContent: "center" }}>
                  <RankBadge score={sampleScore} size={62} locked={locked} clickable={false} />
                </div>
                <div style={{ fontWeight: 800, fontSize: 12, marginTop: 5, color: locked ? "var(--muted-2,#8a92a0)" : tr.glow }}>{tr.label}</div>
                <div style={{ fontSize: 9.5, opacity: 0.5, marginTop: 1 }}>
                  {locked ? "Verrouillé" : rankDates[tr.key] ? new Date(rankDates[tr.key]).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit" }) : "Débloqué"}
                </div>
              </div>
            );
          })}
        </div>
      </section>
      {ctx?.rankG && (
        <RankSummary g={ctx.rankG} score={ctx.rankScore} muscleScores={muscleScores} muscleLabel={muscleLabel}
          rankLabel={(s) => rankProgress(s).label} RankBadge={RankBadge} onOpen={ctx.openRankPage}
          cardStyle={S.card} titleStyle={S.cardTitle} />
      )}
    </div>
  );
}
export function Radar({ scores }) {
  const size = 260, cx = size / 2, cy = size / 2, R = size / 2 - 34, keys = MUSCLES, n = keys.length;
  const pt = (i, r) => { const a = (Math.PI * 2 * i) / n - Math.PI / 2; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  const poly = keys.map((m, i) => pt(i, R * Math.min(1, Math.max(0.04, scores[m.key]))).join(",")).join(" ");
  return (
    <div style={{ display: "flex", justifyContent: "center", marginTop: 8 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {[0.25, 0.5, 0.75, 1].map((g) => <polygon key={g} points={keys.map((_, i) => pt(i, R * g).join(",")).join(" ")} fill="none" stroke="#262b35" strokeWidth="1" />)}
        {keys.map((_, i) => { const [x, y] = pt(i, R); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="#262b35" strokeWidth="1" />; })}
        <polygon points={poly} fill="rgba(224,36,94,.22)" stroke="#e0245e" strokeWidth="2" style={{ animation: "fadeIn .6s ease" }} />
        {keys.map((m, i) => { const [x, y] = pt(i, R * Math.min(1, Math.max(0.04, scores[m.key]))); return <circle key={m.key} cx={x} cy={y} r="3" fill="#ff5c8a" />; })}
        {keys.map((m, i) => { const [x, y] = pt(i, R + 18); return <text key={m.key} x={x} y={y} fontSize="9.5" fill="#8a92a0" textAnchor="middle" dominantBaseline="middle">{m.label}</text>; })}
      </svg>
    </div>
  );
}

/* ---------------------------- MUSCLES --------------------------------- */
export function ExoByMuscle({ lifts, prs, bw, exoCount, exPhotos, onSetPhoto, onOpen, tierFilter = [], setTierFilter = () => {}, exVariants }) {
  const [openMuscle, setOpenMuscle] = useState(MUSCLES[0].key);
  const [search, setSearch] = useState("");
  const [filterMuscles, setFilterMuscles] = useState([]); // [] = tous
  const [filterLoad, setFilterLoad] = useState([]);       // [] = tous types de charge
  const toggleLoad = (k) => setFilterLoad((p) => p.includes(k) ? p.filter((x) => x !== k) : [...p, k]);

  const toggleFilter = (k) => setFilterMuscles((p) => p.includes(k) ? p.filter((x) => x !== k) : [...p, k]);
  // Rang de chaque exercice renseigné (même calcul que l'emblème) -> filtre « mes exos Or / Platine… »
  const tierOf = (ex) => (lifts[ex.key]?.best1RM && bw ? scoreToRank(perfToScore(ex, lifts[ex.key].best1RM, bw)).tierIdx : null);
  const tierCounts = useMemo(() => { const c = TIERS.map(() => 0); EXERCISES.forEach((e) => { const t = tierOf(e); if (t != null) c[t]++; }); return c; }, [lifts, bw, exVariants]);
  const toggleTier = (i) => setTierFilter(tierFilter.includes(i) ? tierFilter.filter((x) => x !== i) : [...tierFilter, i]);
  const q = search.trim().toLowerCase();
  const exoCtx = useContext(ExoCtx);
  const myCustom = EXERCISES.filter((e) => e.custom);

  // mode recherche/filtre : liste plate de résultats
  const searching = q.length > 0 || filterMuscles.length > 0 || tierFilter.length > 0 || filterLoad.length > 0;
  const results = useMemo(() => {
    if (!searching) return [];
    const list = EXERCISES.filter((e) => {
      if (filterMuscles.length && !filterMuscles.includes(e.primary) && !filterMuscles.some((m) => e.muscles[m])) return false;
      if (q && !e.name.toLowerCase().includes(q)) return false;
      if (tierFilter.length && !tierFilter.includes(tierOf(e))) return false;
      if (filterLoad.length && !exAllowedTypes(e).some((t) => filterLoad.includes(t))) return false;
      return true;
    });
    if (tierFilter.length) list.sort((a, b) => perfToScore(b, lifts[b.key].best1RM, bw) - perfToScore(a, lifts[a.key].best1RM, bw));
    return list.slice(0, tierFilter.length ? 400 : 80);
  }, [q, filterMuscles, tierFilter, filterLoad, searching, lifts, bw, exVariants]);

  const renderExoCard = (ex) => {
    const rec = lifts[ex.key];
    const score = rec?.best1RM ? perfToScore(ex, rec.best1RM, bw) : 0;
    return (
      <div key={ex.key} style={{ ...S.exoInner, cursor: "pointer" }}>
        <div onClick={() => onOpen && onOpen(ex.key)} style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
          <ExoThumb exKey={ex.key} photo={exPhotos && exPhotos[ex.key]} size={44} editable onPhoto={onSetPhoto} />
          <div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: 14 }}>{ex.name}{ex.perHand ? <span style={{ fontSize: 11, opacity: 0.5, fontWeight: 500 }}> /main</span> : null}</div>
            <div style={{ fontSize: 11.5, opacity: 0.55, marginBottom: 4 }}><LoadTag ex={ex} />{rec?.best1RM ? (ex.isTime ? `Record : ${Math.round(rec.best1RM)}s` : `1RM estimé : ${fmt1RM(ex, rec.best1RM)}`) : (ex.equipment ? ex.equipment : "Pas encore classé")}{exoCount(ex.key) > 0 ? ` · fait ${exoCount(ex.key)}×` : ""}</div>
            {rec?.best1RM ? <ExoPR exKey={ex.key} showBadge={false} />
              : <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11.5, fontWeight: 700, padding: "3px 9px", borderRadius: 20,
                               background: "color-mix(in srgb, var(--accent,#e0245e) 10%, transparent)", color: "var(--accent,#e0245e)" }}>
                  ＋ {ex.custom ? "Fais une série pour suivre tes records" : "Fais une série pour le classer"}</span>}</div>
          {ex.custom ? <CustomTag ex={ex} /> : rec?.best1RM ? <RankBadge score={score} size={40} muscleKey={ex.primary} /> : <UnrankedBadge size={42} />}
        </div>
        {rec?.best1RM && !ex.custom ? <ExoRankBar exKey={ex.key} style={{ marginTop: 10 }} /> : null}
      </div>
    );
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
      {/* recherche + filtres */}
      <section style={S.card}>
        <div style={{ display: "flex", gap: 8 }}>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="🔍 Rechercher un exercice…" style={S.input} />
          {exoCtx?.openExEditor && <button type="button" onClick={() => exoCtx.openExEditor({ name: search.trim(), muscle: filterMuscles.length === 1 ? filterMuscles[0] : "" }, (key) => onOpen && onOpen(key))}
            style={{ ...S.btnPrimary, flexShrink: 0, padding: "0 14px", whiteSpace: "nowrap" }} aria-label="Créer un exercice">＋ Créer</button>}
        </div>
        <div className="apx-chips" style={S.chipScroll}>
          {MUSCLES.map((m) => (
            <button key={m.key} onClick={() => toggleFilter(m.key)} style={{ ...S.chipBtn, ...(filterMuscles.includes(m.key) ? S.chipBtnOn : {}) }}>{m.label}</button>
          ))}
          {searching && <button onClick={() => { setSearch(""); setFilterMuscles([]); setTierFilter([]); setFilterLoad([]); }} style={{ ...S.chipBtn, color: "#ef4444" }}>✕ Effacer</button>}
        </div>
        <div style={{ fontSize: 11.5, opacity: 0.55, marginTop: 10, fontWeight: 700 }}>Type de charge</div>
        <div className="apx-chips" style={S.chipScroll}>
          {Object.entries(LOAD_TYPES).map(([k, t]) => (
            <button key={k} onClick={() => toggleLoad(k)}
              style={{ ...S.chipBtn, ...(filterLoad.includes(k) ? { ...S.chipBtnOn, borderColor: t.color } : {}) }}>
              <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: t.color, marginRight: 6 }} />{t.label}
            </button>
          ))}
        </div>
        <div style={{ fontSize: 11.5, opacity: 0.55, marginTop: 10, fontWeight: 700 }}>Mes exercices par rang</div>
        <div className="apx-chips" style={S.chipScroll}>
          {TIERS.map((t, i) => (
            <button key={t.key} onClick={() => toggleTier(i)} disabled={!tierCounts[i] && !tierFilter.includes(i)}
              style={{ ...S.chipBtn, display: "inline-flex", alignItems: "center", gap: 5, opacity: tierCounts[i] || tierFilter.includes(i) ? 1 : 0.4,
                       ...(tierFilter.includes(i) ? { ...S.chipBtnOn, borderColor: t.color } : {}) }}>
              <img src={rankImg(t.key, 1)} alt="" style={{ width: 18, height: 18, filter: rankImgFilter(t.key) }} />{t.label} ({tierCounts[i]})
            </button>
          ))}
        </div>
        <div style={{ fontSize: 11, opacity: 0.45, marginTop: 8 }}>{EXERCISES.length} exercices disponibles{searching ? ` · ${results.length} résultat(s)` : ""}</div>
      </section>

      {!searching && myCustom.length > 0 && (
        <div style={S.card}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ ...S.muscleDot, background: "#64748b", boxShadow: "none" }} />
            <div style={{ flex: 1 }}><div style={{ fontWeight: 800, fontSize: 16 }}>Mes exercices</div><div style={{ fontSize: 11.5, opacity: 0.5 }}>{myCustom.length} créé{myCustom.length > 1 ? "s" : ""} · non classés tant qu'ils ne sont pas validés</div></div>
          </div>
          <div style={{ marginTop: 12, display: "grid", gap: 8 }}>{myCustom.map(renderExoCard)}</div>
        </div>
      )}
      {searching ? (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8 }}>
          {results.length === 0 ? <div style={{ ...S.card, textAlign: "center", opacity: 0.5, padding: 24 }}>Aucun exercice trouvé.</div> : results.map(renderExoCard)}
        </div>
      ) : (
      <>
      {MUSCLES.map((m) => {
        const list = EXERCISES.filter((e) => e.primary === m.key && !e.custom);
        if (!list.length) return null;
        const isMuscleOpen = openMuscle === m.key;
        const doneCount = list.filter((e) => lifts[e.key]?.best1RM).length;
        const shown = list.slice(0, 12);
        return (
          <div key={m.key} style={S.card}>
            <div onClick={() => setOpenMuscle(isMuscleOpen ? null : m.key)} style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
              <div style={S.muscleDot} />
              <div style={{ flex: 1 }}><div style={{ fontWeight: 800, fontSize: 16 }}>{m.label}</div><div style={{ fontSize: 11.5, opacity: 0.5 }}>{list.length} exercices · {doneCount} renseignés</div></div>
              <span style={{ opacity: 0.4, fontSize: 20, transform: isMuscleOpen ? "rotate(90deg)" : "none", transition: ".2s" }}>›</span>
            </div>
            {isMuscleOpen && (
              <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
                {shown.map(renderExoCard)}
                {list.length > 12 && <div style={{ fontSize: 12, opacity: 0.5, textAlign: "center", padding: "4px 0" }}>+ {list.length - 12} autres — utilise la recherche ci-dessus</div>}
              </div>
            )}
          </div>
        );
      })}
      </>
      )}
    </div>
  );
}
export function ExoForm({ ex, bw, onSave }) {
  const [weight, setWeight] = useState(""); const [reps, setReps] = useState(""); const [secs, setSecs] = useState("");
  const [pd, setPd] = useState(false);
  if (ex.isTime) {
    const preview = Number(secs) || 0; const score = preview ? perfToScore(ex, preview, bw) : 0;
    return (
      <div>
        <div style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
          <Field label="Temps tenu (s)" value={secs} onChange={setSecs} placeholder="ex. 90" />
          <button style={{ ...S.btnPrimary, opacity: preview ? 1 : 0.4 }} disabled={!preview} onClick={() => { onSave(preview, 0, 0); setSecs(""); }}>Valider</button>
        </div>
        {preview > 0 && !ex.custom && <div style={S.previewBox}>Rang estimé : <b style={{ color: scoreToRank(score).tier.glow }}>{scoreToRank(score).tier.label} {scoreToRank(score).sub}</b></div>}
      </div>
    );
  }
  const pdOn = ex.bw || pd;
  const e1rm = setPerf(ex, { weight, reps, pd }, bw); const score = e1rm ? perfToScore(ex, e1rm, bw) : 0;
  return (
    <div>
      <div style={{ display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap" }}>
        <button title="Au poids du corps" onClick={() => !ex.bw && setPd((v) => !v)} style={{ ...S.pdBtn, ...(pdOn ? S.pdBtnOn : {}), height: 42, cursor: ex.bw ? "default" : "pointer" }}>PD</button>
        <Field label={pdOn ? "Lest (kg, optionnel)" : ex.perHand ? "Charge / main (kg)" : "Charge (kg)"} value={weight} onChange={setWeight} placeholder={pdOn ? "0 = poids du corps" : "ex. 80"} />
        <Field label="Répétitions" value={reps} onChange={setReps} placeholder="ex. 5" />
        <button style={{ ...S.btnPrimary, opacity: e1rm ? 1 : 0.4 }} disabled={!e1rm} onClick={() => { onSave(e1rm, Number(weight), Number(reps)); setWeight(""); setReps(""); }}>Valider</button>
      </div>
      {e1rm > 0 && <div style={S.previewBox}>1RM estimé : <b>{fmt1RM(ex, e1rm)}</b>{ex.custom ? <span style={{ opacity: 0.6 }}> · exo perso, non classé</span> : <> · Rang : <b style={{ color: scoreToRank(score).tier.glow }}>{scoreToRank(score).tier.label} {scoreToRank(score).sub}</b></>}{pdOn && <span style={{ opacity: 0.5 }}> (corps {bw} + {weight || 0})</span>}</div>}
    </div>
  );
}

/* PR optionnel */
export function PRInput({ ex, value, onSave }) {
  const [open, setOpen] = useState(false); const [v, setV] = useState(value ? String(value) : "");
  if (ex.isTime) return null;
  return (
    <div style={{ marginTop: 12, background: "var(--inner,#0e1218)", borderRadius: 10, padding: "10px 12px" }}>
      <div onClick={() => setOpen(!open)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}>
        <span style={{ fontSize: 12.5, fontWeight: 600, opacity: 0.8 }}>🏆 Record personnel (PR) {value ? `: ${value} kg` : "(optionnel)"}</span>
        <span style={{ fontSize: 12, color: "#e0245e" }}>{open ? "Fermer" : value ? "Modifier" : "Ajouter"}</span>
      </div>
      {open && (
        <div style={{ display: "flex", gap: 8, alignItems: "flex-end", marginTop: 8 }}>
          <Field label="Charge max (kg)" value={v} onChange={setV} placeholder="ex. 120" />
          <button style={S.btnPrimary} onClick={() => { onSave(Number(v) || 0); setOpen(false); }}>OK</button>
        </div>
      )}
    </div>
  );
}

function Field({ label, value, onChange, placeholder }) {
  return (
    <label style={{ display: "block", flex: "1 1 110px" }}>
      <span style={{ fontSize: 11, opacity: 0.55, display: "block", marginBottom: 4 }}>{label}</span>
      <input type="text" inputMode="decimal" value={value} placeholder={placeholder}
        onChange={(e) => { const v = e.target.value.replace(",", "."); if (v === "" || /^\d*\.?\d*$/.test(v)) onChange(v); }} style={S.input} />
    </label>
  );
}

/* ---------------------------- SÉANCES --------------------------------- */

/* ---------------------------- SÉANCES --------------------------------- */
/* ---------------- SÉANCE DEPUIS UNE VIDÉO YOUTUBE ---------------------
   1. Colle l'URL d'une vidéo d'entraînement → on récupère son titre.
   2. Colle la description / liste d'exercices de la vidéo → détection
      automatique des exos (base APEX + alias) et des séries×reps (4x8, etc.).
   3. Ajuste, puis enregistre : la vidéo reste attachée à la séance et se
      regarde directement pendant l'entraînement. */
export function parseYtWorkoutText(text) {
  const found = []; const seen = new Set();
  const lines = String(text || "").split(/\n+/);
  for (const raw of lines) {
    const line = raw.trim(); if (!line || line.length > 120) continue;
    // motifs "4x8", "4 x 8-12", "3 séries de 12", "3 sets of 10", "8 reps"
    const sr = line.match(/(\d{1,2})\s*[x×*]\s*(\d{1,2})(?:\s*[-–à]\s*\d{1,2})?/i)
      || line.match(/(\d{1,2})\s*(?:séries?|series|sets?)\s*(?:de|of|x)?\s*(\d{1,2})?/i);
    // nettoie la ligne pour le matching (retire chiffres/horodatages/puces)
    const cleaned = line.replace(/^\s*[\d:.\-–•·)\]]+\s*/, "").replace(/(\d{1,2})\s*[x×*]\s*[\d\-–à ]+/gi, "")
      .replace(/(\d{1,2})\s*(?:séries?|series|sets?|reps?)(\s*(?:de|of|x)?\s*\d{0,2})?/gi, "").replace(/[()[\]#@]/g, " ").trim();
    if (cleaned.length < 3) continue;
    const key = matchExercise(cleaned);
    if (key && !seen.has(key)) {
      seen.add(key);
      found.push({ key, sets: sr ? Math.min(10, Math.max(1, Number(sr[1]) || 3)) : 3, targetReps: sr && sr[2] ? Math.min(50, Math.max(1, Number(sr[2]))) : 8, rest: 90 });
    }
  }
  return found;
}
