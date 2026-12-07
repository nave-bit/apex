// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { useState, useMemo } from "react";
import { YtEmbed } from "../components/YtEmbed.jsx";
import { MuscleIcon } from "../components/ui.jsx";
import { EX_BY_KEY, parseYtId } from "../data/exercises.jsx";
import { PRESET_ROUTINES } from "../data/programs.js";
import { uid } from "../lib/helpers.jsx";
import { parseYtWorkoutText } from "./Ranks.jsx";
import { S } from "../styles.js";

function YoutubeImport({ onImport, onCancel }) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const vid = parseYtId(url);
  const parsed = useMemo(() => parseYtWorkoutText(desc), [desc]);
  const [removedKeys, setRemovedKeys] = useState([]);
  const exercises = parsed.filter((e) => !removedKeys.includes(e.key));

  // Récupère le titre de la vidéo — seulement quand l'utilisateur charge l'aperçu (RGPD).
  const fetchTitle = () => {
    if (!vid || title) return;
    setLoading(true);
    fetch(`https://noembed.com/embed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${vid}`)}`)
      .then((r) => r.json()).then((d) => { if (d && typeof d.title === "string") setTitle((t) => t || d.title.slice(0, 60)); })
      .catch(() => {}).finally(() => setLoading(false));
  };

  const save = () => {
    if (!vid) { setErr("Colle d'abord un lien YouTube valide."); return; }
    if (!exercises.length) { setErr("Aucun exercice détecté — colle la description de la vidéo ou tape la liste des exos (un par ligne)."); return; }
    onImport({ name: (title || "Séance YouTube").slice(0, 60), ytId: vid, exercises });
  };

  return (
    <div style={{ ...S.overlay, alignItems: "center", padding: 16 }}>
      <div style={{ ...S.card, width: "100%", maxWidth: 480, maxHeight: "90vh", overflowY: "auto", animation: "popIn .25s ease" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <div style={{ fontSize: 17, fontWeight: 800 }}>🎬 Séance depuis YouTube</div>
          <button style={{ ...S.btnGhost, padding: "4px 10px" }} onClick={onCancel} aria-label="Fermer">×</button>
        </div>

        <div style={S.miniLabel}>1 · Lien de la vidéo</div>
        <input value={url} onChange={(e) => { setUrl(e.target.value); setErr(""); }} placeholder="https://youtube.com/watch?v=…" style={{ ...S.input, marginTop: 6 }} />
        {vid && (
          <div style={{ marginTop: 10 }}>
            <YtEmbed id={vid} title="Aperçu vidéo" onActivate={fetchTitle} />
          </div>
        )}

        <div style={{ ...S.miniLabel, marginTop: 14 }}>2 · Nom de la séance</div>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={loading ? "Récupération du titre…" : "ex. Full body maison 30 min"} style={{ ...S.input, marginTop: 6 }} />

        <div style={{ ...S.miniLabel, marginTop: 14 }}>3 · Description / liste des exercices</div>
        <div style={{ fontSize: 11.5, opacity: 0.6, margin: "4px 0 6px" }}>Colle la description de la vidéo (ou tape les exos, un par ligne : « Développé couché 4x8 »). Les exercices sont détectés automatiquement.</div>
        <textarea value={desc} onChange={(e) => { setDesc(e.target.value); setErr(""); }} rows={6} placeholder={"Squat 4x8\nDéveloppé couché 4x10\nTractions 3x8\n…"} style={{ ...S.input, resize: "vertical", fontFamily: "inherit", lineHeight: 1.5 }} />

        {desc.trim() && (
          <div style={{ marginTop: 10 }}>
            <div style={S.miniLabel}>Exercices détectés ({exercises.length})</div>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6, marginTop: 6 }}>
              {exercises.length === 0 && <div style={{ opacity: 0.5, fontSize: 13, padding: 8 }}>Rien de reconnu pour l'instant…</div>}
              {exercises.map((e) => { const ex = EX_BY_KEY[e.key]; return (
                <div key={e.key} style={S.pickRow}>
                  <MuscleIcon muscles={ex.muscles} size={30} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>{ex.name}</div>
                    <div style={{ fontSize: 11, opacity: 0.55 }}>{e.sets} séries × {e.targetReps} reps</div>
                  </div>
                  <button style={{ ...S.btnGhost, color: "#ff6b6b", padding: "3px 9px", fontSize: 13 }} onClick={() => setRemovedKeys((p) => [...p, e.key])} aria-label="Retirer cet exercice">×</button>
                </div>
              ); })}
            </div>
          </div>
        )}

        {err && <div style={{ fontSize: 12.5, color: "#ff6b6b", marginTop: 10 }}>{err}</div>}
        <button style={{ ...S.btnPrimary, width: "100%", padding: 13, marginTop: 14, opacity: vid && exercises.length ? 1 : 0.5 }} onClick={save}>
          Enregistrer la séance {exercises.length ? `(${exercises.length} exos)` : ""}
        </button>
        <div style={{ fontSize: 11, opacity: 0.5, marginTop: 8, textAlign: "center" }}>La vidéo restera visionnable pendant la séance (bouton « ▶ Vidéo de la séance »).</div>
      </div>
    </div>
  );
}

export function Seances({ routines, history, onNew, onEdit, onDelete, onStart, onExport, onAddPreset, onImportYt }) {
  const [ytOpen, setYtOpen] = useState(false);
  const [showPresets, setShowPresets] = useState(routines.length === 0);
  // dernière date où chaque routine a été faite (par nom)
  const lastDone = {};
  (history || []).forEach((s) => { const t = +new Date(s.date); routines.forEach((r) => { if (s.routineId === r.id || s.name === r.name) { if (!lastDone[r.id] || t > lastDone[r.id]) lastDone[r.id] = t; } }); });
  // recommandée = celle faite il y a le plus longtemps (ou jamais faite)
  let recommendedId = null, oldest = Infinity;
  routines.forEach((r) => { const t = lastDone[r.id] || 0; if (t < oldest) { oldest = t; recommendedId = r.id; } });
  const daysSince = (id) => lastDone[id] ? Math.floor((Date.now() - lastDone[id]) / 864e5) : null;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
      <button style={{ ...S.btnPrimary, width: "100%", padding: 14, fontSize: 15 }} onClick={onNew}>+ Créer ma séance</button>
      <button style={{ ...S.btnGhost, width: "100%", padding: 13, fontSize: 14, fontWeight: 700 }} onClick={() => setYtOpen(true)}>🎬 Créer une séance depuis une vidéo YouTube</button>
      {ytOpen && <YoutubeImport onImport={(r) => { setYtOpen(false); onImportYt && onImportYt(r); }} onCancel={() => setYtOpen(false)} />}

      <section style={S.card}>
        <div onClick={() => setShowPresets(!showPresets)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}>
          <div><div style={{ fontWeight: 800, fontSize: 16 }}>📋 Séances préconstruites</div><div style={{ fontSize: 11.5, opacity: 0.5 }}>{PRESET_ROUTINES.length} programmes prêts à l'emploi</div></div>
          <span style={{ opacity: 0.4, fontSize: 20, transform: showPresets ? "rotate(90deg)" : "none", transition: ".2s" }}>›</span>
        </div>
        {showPresets && (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10, marginTop: 12 }}>
            {PRESET_ROUTINES.map((p) => (
              <div key={p.id} style={{ ...S.exoInner, borderLeft: "3px solid #4f7bd6", background: "color-mix(in srgb, #4f7bd6 8%, var(--inner,#10151d))" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 9.5, fontWeight: 800, color: "#4f7bd6", background: "rgba(79,123,214,.12)", border: "1px solid rgba(79,123,214,.4)", padding: "2px 6px", borderRadius: 5 }}>PRÉCONSTRUITE</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: 14.5, marginTop: 6 }}>{p.name}</div>
                <div style={{ fontSize: 12, opacity: 0.55, marginTop: 2 }}>{p.desc}</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 8 }}>{p.exercises.map((e) => <span key={e.key} style={{ ...S.chip, fontSize: 11 }}>{EX_BY_KEY[e.key]?.name || e.key}</span>)}</div>
                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  <button style={{ ...S.btnPrimary, flex: 1, fontSize: 13 }} onClick={() => onStart({ ...p, id: uid() })}>▶ Démarrer</button>
                  <button style={{ ...S.btnGhost, fontSize: 13 }} onClick={() => onAddPreset(p)}>+ Mes séances</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {routines.length > 0 && (
        <div style={{ display: "flex", gap: 12, fontSize: 11, opacity: 0.6, padding: "0 2px" }}>
          <span>🟢 Recommandée</span><span>🔴 Faite récemment</span>
        </div>
      )}
      {routines.length > 0 && <div style={{ ...S.miniLabel, marginTop: 2 }}>Mes séances</div>}
      {routines.map((r) => {
        const d = daysSince(r.id);
        const isReco = r.id === recommendedId;
        const recent = d != null && d <= 3;
        const borderColor = isReco ? "#22c55e" : recent ? "var(--accent,#e0245e)" : "var(--card-border,#1f2530)";
        const bg = isReco ? "color-mix(in srgb, #22c55e 7%, var(--card,#141921))" : recent ? "color-mix(in srgb, var(--accent,#e0245e) 6%, var(--card,#141921))" : "var(--card,#141921)";
        return (
        <div key={r.id} style={{ ...S.card, borderColor, background: bg }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div style={{ fontWeight: 800, fontSize: 17 }}>{r.name || "Séance sans nom"}</div>
            {isReco ? <span style={{ fontSize: 10.5, fontWeight: 700, color: "#16a34a", background: "rgba(34,197,94,.14)", padding: "3px 8px", borderRadius: 6, whiteSpace: "nowrap" }}>RECOMMANDÉE</span>
              : recent ? <span style={{ fontSize: 10.5, fontWeight: 700, color: "#e0245e", background: "rgba(224,36,94,.12)", padding: "3px 8px", borderRadius: 6, whiteSpace: "nowrap" }}>RÉCENTE</span> : null}
          </div>
          <div style={{ fontSize: 12.5, opacity: 0.55, marginTop: 2 }}>{r.exercises.length} exercices{d != null ? ` · faite il y a ${d === 0 ? "aujourd'hui" : d === 1 ? "1 jour" : d + " jours"}` : " · jamais faite"}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>{r.exercises.map((e) => <span key={e.key} style={S.chip}>{EX_BY_KEY[e.key]?.name || e.key}</span>)}</div>
          <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
            <button style={{ ...S.btnPrimary, flex: 1 }} onClick={() => onStart(r)}>▶ Démarrer</button>
            <button style={S.btnGhost} onClick={() => onEdit(r)}>Modifier</button>
            <button style={S.btnGhost} onClick={() => onExport(r)}>Partager</button>
            <button style={{ ...S.btnGhost, color: "#ff6b6b" }} onClick={() => onDelete(r.id)}>Suppr.</button>
          </div>
        </div>
      ); })}
    </div>
  );
}
