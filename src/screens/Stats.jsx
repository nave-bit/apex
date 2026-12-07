// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { useState, useMemo, useEffect } from "react";
import { ProgressChart } from "../components/widgets.jsx";
import { EX_BY_KEY } from "../data/exercises.jsx";
import { CARDIO_BY_KEY } from "../data/programs.js";
import { bestPerfOf } from "../lib/helpers.jsx";
import { store } from "../lib/storage.js";
import { fmtDur } from "../lib/training.jsx";
import { S } from "../styles.js";
import { isWarmup } from "../lib/setTypes.js";

/* ----------------------------- STATS --------------------------------- */
const PERIODS = [
  { key: "1m", label: "1 mois", days: 30 },
  { key: "3m", label: "3 mois", days: 90 },
  { key: "6m", label: "6 mois", days: 182 },
  { key: "1y", label: "1 an", days: 365 },
  { key: "all", label: "Tout", days: 99999 },
];
/* Grande courbe avec axes et grille, plusieurs points. */
function BigChart({ points, color = "#e0245e", unit = "" }) {
  if (!points || points.length < 1) return <div style={{ fontSize: 13, opacity: 0.45, padding: "24px 0", textAlign: "center" }}>Aucune donnée sur cette période.</div>;
  if (points.length === 1) {
    return <div style={{ fontSize: 13, opacity: 0.6, padding: "24px 0", textAlign: "center" }}>1 seul point : {Math.round(points[0].value)}{unit}. Il en faut 2+ pour une courbe.</div>;
  }
  const W = 320, H = 160, padL = 34, padB = 22, padT = 10, padR = 8;
  const xs = points.map((p) => +new Date(p.date));
  const ys = points.map((p) => p.value);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  let minY = Math.min(...ys), maxY = Math.max(...ys);
  if (minY === maxY) { minY = minY * 0.9; maxY = maxY * 1.1 || 1; }
  const sx = (x) => padL + ((x - minX) / (maxX - minX || 1)) * (W - padL - padR);
  const sy = (y) => H - padB - ((y - minY) / (maxY - minY || 1)) * (H - padT - padB);
  const d = points.map((p, i) => `${i ? "L" : "M"}${sx(+new Date(p.date)).toFixed(1)},${sy(p.value).toFixed(1)}`).join(" ");
  const area = `${d} L${sx(maxX).toFixed(1)},${H - padB} L${sx(minX).toFixed(1)},${H - padB} Z`;
  const gid = "bg" + color.replace("#", "");
  const yticks = [minY, (minY + maxY) / 2, maxY];
  const fmtDate = (t) => new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }}>
      <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.28" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      {yticks.map((y, i) => (<g key={i}><line x1={padL} y1={sy(y)} x2={W - padR} y2={sy(y)} stroke="#222831" strokeWidth="1" /><text x={4} y={sy(y) + 3} fontSize="8.5" fill="#8a92a0">{Math.round(y)}</text></g>))}
      <path d={area} fill={`url(#${gid})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((p, i) => <circle key={i} cx={sx(+new Date(p.date))} cy={sy(p.value)} r="2.5" fill={color} />)}
      <text x={padL} y={H - 6} fontSize="8.5" fill="#8a92a0">{fmtDate(minX)}</text>
      <text x={W - padR} y={H - 6} fontSize="8.5" fill="#8a92a0" textAnchor="end">{fmtDate(maxX)}</text>
    </svg>
  );
}

export function StatsTab({ history, cardio, bw }) {
  const [period, setPeriod] = useState("6m");
  const [exKey, setExKey] = useState("__volume__");
  const cutoff = Date.now() - (PERIODS.find((p) => p.key === period).days) * 864e5;

  // liste des exos présents dans l'historique
  const exosInHistory = useMemo(() => {
    const set = new Set();
    history.forEach((s) => s.exercises?.forEach((e) => set.add(e.key)));
    return [...set].map((k) => ({ key: k, name: EX_BY_KEY[k]?.name || k })).sort((a, b) => a.name.localeCompare(b.name));
  }, [history]);

  // points selon sélection
  const data = useMemo(() => {
    const inRange = history.filter((s) => +new Date(s.date) >= cutoff);
    if (exKey === "__volume__") {
      // volume total par séance
      return inRange.map((s) => {
        let v = 0; s.exercises?.forEach((e) => e.sets.forEach((st) => { if (!isWarmup(st)) v += (Number(st.weight) || 0) * (Number(st.reps) || 0); }));
        return { date: s.date, value: v };
      }).filter((p) => p.value > 0).sort((a, b) => +new Date(a.date) - +new Date(b.date));
    }
    if (exKey === "__cardio__") {
      return cardio.filter((c) => +new Date(c.date) >= cutoff).map((c) => ({ date: c.date, value: c.kcal })).sort((a, b) => +new Date(a.date) - +new Date(b.date));
    }
    // 1RM estimé max par séance pour l'exo choisi
    const ex = EX_BY_KEY[exKey];
    const pts = [];
    inRange.forEach((s) => {
      const f = s.exercises?.find((e) => e.key === exKey); if (!f) return;
      const best = ex ? bestPerfOf(ex, f.sets, bw) : 0;
      if (best > 0) pts.push({ date: s.date, value: best });
    });
    return pts.sort((a, b) => +new Date(a.date) - +new Date(b.date));
  }, [history, cardio, exKey, cutoff]);

  // résumé chiffré
  const summary = useMemo(() => {
    if (data.length < 1) return null;
    const first = data[0].value, last = data[data.length - 1].value;
    const max = Math.max(...data.map((d) => d.value));
    const diff = last - first;
    const pct = first > 0 ? Math.round((diff / first) * 100) : 0;
    return { first, last, max, diff, pct, n: data.length };
  }, [data]);

  const unit = exKey === "__volume__" ? " kg" : exKey === "__cardio__" ? " kcal" : EX_BY_KEY[exKey]?.isTime ? " s" : " kg";
  const color = exKey === "__cardio__" ? "#5ce0e0" : exKey === "__volume__" ? "#ffb55c" : "#e0245e";

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
      <section style={S.card}>
        <div style={S.cardTitle}>Que veux-tu suivre ?</div>
        <select value={exKey} onChange={(e) => setExKey(e.target.value)} style={{ ...S.input, marginTop: 8, appearance: "auto" }}>
          <option value="__volume__">📊 Volume total (toutes séances)</option>
          <option value="__cardio__">🏃 Cardio (calories)</option>
          <optgroup label="Par exercice">
            {exosInHistory.map((e) => <option key={e.key} value={e.key}>{e.name}</option>)}
          </optgroup>
        </select>
        <div style={{ display: "flex", gap: 6, marginTop: 12, flexWrap: "wrap" }}>
          {PERIODS.map((p) => <button key={p.key} onClick={() => setPeriod(p.key)} style={{ ...S.periodBtn, ...(period === p.key ? S.periodBtnOn : {}) }}>{p.label}</button>)}
        </div>
      </section>

      <section style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>{exKey === "__volume__" ? "Volume par séance" : exKey === "__cardio__" ? "Calories par sortie" : EX_BY_KEY[exKey]?.name}</div>
          {summary && <div style={{ fontSize: 12, fontWeight: 700, color: summary.diff >= 0 ? "#4ade80" : "#ff6b6b" }}>{summary.diff >= 0 ? "▲" : "▼"} {summary.pct >= 0 ? "+" : ""}{summary.pct}%</div>}
        </div>
        <BigChart points={data} color={color} unit={unit} />
        {summary && (
          <div style={{ display: "flex", justifyContent: "space-around", textAlign: "center", marginTop: 12, paddingTop: 12, borderTop: "1px solid #232833" }}>
            <div><div style={{ fontSize: 11, opacity: 0.5 }}>Début</div><div style={{ fontWeight: 800 }}>{Math.round(summary.first)}{unit}</div></div>
            <div><div style={{ fontSize: 11, opacity: 0.5 }}>Actuel</div><div style={{ fontWeight: 800, color }}>{Math.round(summary.last)}{unit}</div></div>
            <div><div style={{ fontSize: 11, opacity: 0.5 }}>Record</div><div style={{ fontWeight: 800 }}>{Math.round(summary.max)}{unit}</div></div>
            <div><div style={{ fontSize: 11, opacity: 0.5 }}>Points</div><div style={{ fontWeight: 800 }}>{summary.n}</div></div>
          </div>
        )}
      </section>
    </div>
  );
}

/* ---------------------------- CALENDRIER ----------------------------- */
export function Calendar({ history, cardio, onGoToSession }) {
  const [selDay, setSelDay] = useState(null);
  const [month, setMonth] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; });
  const days = new Date(month.y, month.m + 1, 0).getDate();
  const firstDay = (new Date(month.y, month.m, 1).getDay() + 6) % 7; // lundi=0
  const sessionsByDay = {};
  [...history.map((s) => ({ ...s, kind: "muscu" })), ...cardio.map((c) => ({ ...c, kind: "cardio" }))].forEach((e) => {
    const d = new Date(e.date); if (d.getFullYear() === month.y && d.getMonth() === month.m) { const day = d.getDate(); (sessionsByDay[day] = sessionsByDay[day] || []).push(e.kind); }
  });
  const monthNames = ["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"];
  const prevM = () => { setSelDay(null); setMonth((p) => p.m === 0 ? { y: p.y - 1, m: 11 } : { y: p.y, m: p.m - 1 }); };
  const nextM = () => { setSelDay(null); setMonth((p) => p.m === 11 ? { y: p.y + 1, m: 0 } : { y: p.y, m: p.m + 1 }); };
  const today = new Date(); const isToday = (d) => today.getFullYear() === month.y && today.getMonth() === month.m && today.getDate() === d;
  const daySessions = selDay ? history.filter((s) => { const d = new Date(s.date); return d.getFullYear() === month.y && d.getMonth() === month.m && d.getDate() === selDay; }) : [];
  const dayCardio = selDay ? cardio.filter((c) => { const d = new Date(c.date); return d.getFullYear() === month.y && d.getMonth() === month.m && d.getDate() === selDay; }) : [];
  const totalMonth = Object.keys(sessionsByDay).length;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
      <section style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <button style={S.stepBtn} onClick={prevM} aria-label="Mois précédent">‹</button>
          <div style={{ fontWeight: 800, fontSize: 16 }}>{monthNames[month.m]} {month.y}</div>
          <button style={S.stepBtn} onClick={nextM} aria-label="Mois suivant">›</button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 4, marginBottom: 6 }}>
          {["L","M","M","J","V","S","D"].map((d, i) => <div key={i} style={{ textAlign: "center", fontSize: 11, opacity: 0.4, fontWeight: 700 }}>{d}</div>)}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 4 }}>
          {Array.from({ length: firstDay }).map((_, i) => <div key={"e" + i} />)}
          {Array.from({ length: days }).map((_, i) => {
            const day = i + 1; const kinds = sessionsByDay[day]; const has = !!kinds;
            const muscu = kinds?.includes("muscu"); const card = kinds?.includes("cardio");
            return (
              <div key={day} onClick={() => setSelDay(selDay === day ? null : day)} style={{ aspectRatio: "1", borderRadius: 10, cursor: "pointer", background: selDay === day ? "var(--accent,#e0245e)" : has ? "color-mix(in srgb, var(--accent,#e0245e) 12%, var(--card,#141921))" : "var(--inner,#10151d)", color: selDay === day ? "#fff" : "inherit", border: "1px solid", borderColor: has || isToday(day) ? "var(--accent,#e0245e)" : "var(--card-border,#1c222d)", borderStyle: isToday(day) && !has ? "dashed" : "solid", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontSize: 12, position: "relative", transition: "background .15s" }}>
                <span style={{ opacity: has ? 1 : 0.4, fontWeight: has ? 700 : 400 }}>{day}</span>
                {has && <div style={{ display: "flex", gap: 2, marginTop: 2 }}>{muscu && <div style={{ width: 5, height: 5, borderRadius: 99, background: "#e0245e" }} />}{card && <div style={{ width: 5, height: 5, borderRadius: 99, background: "#5ce0e0" }} />}</div>}
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 14, marginTop: 12, fontSize: 11.5, opacity: 0.6, justifyContent: "center" }}>
          <span>🔴 Muscu</span><span>🔵 Cardio</span><span>{totalMonth} jour(s) actif(s)</span>
        </div>
      </section>
      {selDay && (
        <section style={{ ...S.card, animation: "fadeIn .2s" }}>
          <div style={S.cardTitle}>{new Date(month.y, month.m, selDay).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</div>
          {!daySessions.length && !dayCardio.length && <div style={{ fontSize: 13, opacity: 0.55, marginTop: 6 }}>Repos ce jour-là 😴</div>}
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8, marginTop: 10 }}>
            {daySessions.map((s) => (
              <button key={s.id} style={S.alertRow} onClick={() => onGoToSession && onGoToSession(s.id)}>
                <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                  <b>{s.name || "Séance"}</b> · {new Date(s.date).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}{s.durationSec ? ` · ${fmtDur(s.durationSec)}` : ""}
                  <div style={{ fontSize: 11.5, opacity: 0.7, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.gymName ? `📍 ${s.gymName} · ` : ""}{(s.exercises || []).map((e) => EX_BY_KEY[e.key]?.name || e.key).join(", ")}</div>
                </span>
                <span style={{ fontWeight: 800, flexShrink: 0 }}>Voir ›</span>
              </button>
            ))}
            {dayCardio.map((c) => <div key={c.id} style={{ ...S.exoInner, fontSize: 13 }}>{CARDIO_BY_KEY[c.type]?.icon || "🏃"} {CARDIO_BY_KEY[c.type]?.label || "Cardio"}{c.minutes ? ` · ${c.minutes} min` : ""}{c.kcal ? ` · ${c.kcal} kcal` : ""}</div>)}
          </div>
        </section>
      )}
    </div>
  );
}

/* ----------------------------- MESURES ------------------------------- */
export function Measures({ profile, setProfile, flash }) {
  const [measures, setMeasures] = useState(() => store.get("apex_measures", []));
  useEffect(() => store.set("apex_measures", measures), [measures]);
  const [poids, setPoids] = useState("");
  const num = (set) => (e) => { const v = e.target.value.replace(",", "."); if (v === "" || /^\d*\.?\d*$/.test(v)) set(v); };
  const add = () => { if (!poids) return; const entry = { date: new Date().toISOString(), poids: Number(poids) }; setMeasures((p) => [entry, ...p].slice(0, 200)); setProfile({ ...profile, bodyweight: Number(poids) }); setPoids(""); flash("Mesure enregistrée ✓"); };
  const pts = [...measures].reverse().map((m) => ({ date: m.date, value: m.poids }));
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
      <section style={S.card}>
        <div style={S.cardTitle}>Suivi du poids de corps</div>
        <div style={{ display: "flex", gap: 10, alignItems: "flex-end", marginTop: 10 }}>
          <label style={{ flex: 1 }}><span style={S.obLabel}>Poids actuel (kg)</span><input inputMode="decimal" value={poids} onChange={num(setPoids)} placeholder={String(profile.bodyweight || "75")} style={S.input} /></label>
          <button style={S.btnPrimary} onClick={add}>Ajouter</button>
        </div>
      </section>
      {pts.length >= 1 && <section style={S.card}><div style={S.cardTitle}>Évolution</div><div style={{ marginTop: 8 }}><ProgressChart points={pts} /></div></section>}
      {measures.length > 0 && (
        <section style={S.card}>
          <div style={S.miniLabel}>Historique</div>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6, marginTop: 8 }}>
            {measures.slice(0, 20).map((m, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, padding: "6px 0", borderBottom: "1px solid #1c222d" }}>
                <span style={{ opacity: 0.6 }}>{new Date(m.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}</span>
                <span style={{ fontWeight: 700 }}>{m.poids} kg</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
