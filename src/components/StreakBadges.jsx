// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { useState, useMemo } from "react";
import { S } from "../styles.js";
import { isWarmup } from "../lib/setTypes.js";

/* ----------------------------- PROFIL (hub) -------------------------- */
/* Streak hebdomadaire : nombre de semaines consécutives (jusqu'à cette semaine
   ou la précédente) avec au moins une séance. + stats utiles. */
function weekKey(d) {
  const dt = new Date(d); dt.setHours(0, 0, 0, 0);
  // jeudi de la semaine ISO
  dt.setDate(dt.getDate() + 3 - ((dt.getDay() + 6) % 7));
  const week1 = new Date(dt.getFullYear(), 0, 4);
  const wn = 1 + Math.round(((dt - week1) / 864e5 - 3 + ((week1.getDay() + 6) % 7)) / 7);
  return `${dt.getFullYear()}-${wn}`;
}
function computeStreak(history) {
  if (!history?.length) return { current: 0, best: 0, weekCount: 0, total: 0 };
  const weeks = new Set(history.map((s) => weekKey(s.date)));
  // semaines consécutives en remontant depuis cette semaine
  const now = new Date();
  let cur = 0; let cursor = new Date(now);
  // tolère que la semaine en cours n'ait pas encore de séance : on démarre à la dernière semaine active
  const thisWk = weekKey(now);
  if (!weeks.has(thisWk)) cursor.setDate(cursor.getDate() - 7);
  while (weeks.has(weekKey(cursor))) { cur++; cursor.setDate(cursor.getDate() - 7); }
  // meilleur streak historique
  let best = 0, run = 0, prev = null;
  // reconstruit les dates de semaine pour comparer la continuité
  const weekDates = history.map((s) => { const d = new Date(s.date); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); d.setHours(0,0,0,0); return +d; });
  const uniq = [...new Set(weekDates)].sort((a, b) => a - b);
  uniq.forEach((t) => { if (prev != null && t - prev === 7 * 864e5) run++; else run = 1; prev = t; if (run > best) best = run; });
  // séances des 7 derniers jours
  const weekCount = history.filter((s) => Date.now() - +new Date(s.date) < 7 * 864e5).length;
  return { current: cur, best: Math.max(best, cur), weekCount, total: history.length };
}

const BADGES = [
  // Régularité
  { id: "first", cat: "Régularité", emoji: "🌱", label: "Première séance", desc: "Termine ta toute première séance.", test: (c) => c.total >= 1, prog: (c) => ({ cur: c.total, target: 1, unit: "" }) },
  { id: "s10", cat: "Régularité", emoji: "💪", label: "Habitué", desc: "Termine 10 séances au total.", test: (c) => c.total >= 10, prog: (c) => ({ cur: c.total, target: 10, unit: "" }) },
  { id: "s50", cat: "Régularité", emoji: "🏋️", label: "Assidu", desc: "Termine 50 séances au total.", test: (c) => c.total >= 50, prog: (c) => ({ cur: c.total, target: 50, unit: "" }) },
  { id: "s100", cat: "Régularité", emoji: "🦾", label: "Machine", desc: "Termine 100 séances au total.", test: (c) => c.total >= 100, prog: (c) => ({ cur: c.total, target: 100, unit: "" }) },
  { id: "streak4", cat: "Régularité", emoji: "🔥", label: "En feu", desc: "Entraîne-toi 4 semaines consécutives.", test: (c) => c.best >= 4, prog: (c) => ({ cur: c.best, target: 4, unit: " sem" }) },
  { id: "streak12", cat: "Régularité", emoji: "🌋", label: "Inarrêtable", desc: "Entraîne-toi 12 semaines consécutives.", test: (c) => c.best >= 12, prog: (c) => ({ cur: c.best, target: 12, unit: " sem" }) },
  // Niveau & records
  { id: "lvl5", cat: "Progression", emoji: "⭐", label: "Niveau 5", desc: "Atteins le niveau 5.", test: (c) => c.level >= 5, prog: (c) => ({ cur: c.level, target: 5, unit: "" }) },
  { id: "lvl15", cat: "Progression", emoji: "🌟", label: "Niveau 15", desc: "Atteins le niveau 15.", test: (c) => c.level >= 15, prog: (c) => ({ cur: c.level, target: 15, unit: "" }) },
  { id: "pr1", cat: "Progression", emoji: "🏆", label: "Premier record", desc: "Bats ton premier record personnel (PR).", test: (c) => c.prCount >= 1, prog: (c) => ({ cur: c.prCount, target: 1, unit: "" }) },
  { id: "pr10", cat: "Progression", emoji: "👑", label: "Briseur de records", desc: "Enregistre 10 records personnels.", test: (c) => c.prCount >= 10, prog: (c) => ({ cur: c.prCount, target: 10, unit: "" }) },
  { id: "vol5k", cat: "Progression", emoji: "🐘", label: "5 tonnes", desc: "Soulève 5000 kg de volume dans une seule séance.", test: (c) => c.maxVolume >= 5000, prog: (c) => ({ cur: Math.round(c.maxVolume), target: 5000, unit: " kg" }) },
  { id: "explorer", cat: "Progression", emoji: "🧭", label: "Explorateur", desc: "Travaille 8 exercices différents.", test: (c) => c.distinctEx >= 8, prog: (c) => ({ cur: c.distinctEx, target: 8, unit: "" }) },
  // Force relative au poids de corps
  { id: "bench1x", cat: "Force relative", emoji: "🛏️", label: "Couché = ton poids", desc: "Développé couché à 1× ton poids de corps (1RM estimé).", test: (c) => c.rel("bench") >= 1, prog: (c) => ({ cur: c.lift("bench"), target: Math.round(c.bw), unit: " kg" }) },
  { id: "squat15", cat: "Force relative", emoji: "🦵", label: "Squat 1,5×", desc: "Squat à 1,5× ton poids de corps (1RM estimé).", test: (c) => c.rel("squat") >= 1.5, prog: (c) => ({ cur: c.lift("squat"), target: Math.round(c.bw * 1.5), unit: " kg" }) },
  { id: "dead2x", cat: "Force relative", emoji: "🪨", label: "Terre 2×", desc: "Soulevé de terre à 2× ton poids de corps (1RM estimé).", test: (c) => c.rel("deadlift") >= 2, prog: (c) => ({ cur: c.lift("deadlift"), target: Math.round(c.bw * 2), unit: " kg" }) },
  { id: "ohp075", cat: "Force relative", emoji: "🏗️", label: "Militaire 0,75×", desc: "Développé militaire à 0,75× ton poids de corps (1RM estimé).", test: (c) => c.rel("ohp") >= 0.75, prog: (c) => ({ cur: c.lift("ohp"), target: Math.round(c.bw * 0.75), unit: " kg" }) },
  // Calisthénie
  { id: "firstPull", cat: "Calisthénie", emoji: "🧗", label: "Première figure", desc: "Réussis ta première traction (calisthénie).", test: (c) => c.reps("pullup") >= 1, prog: (c) => ({ cur: c.reps("pullup"), target: 1, unit: " rep" }) },
  { id: "pull10", cat: "Calisthénie", emoji: "🚀", label: "10 tractions", desc: "10 tractions sur une même série.", test: (c) => c.reps("pullup") >= 10, prog: (c) => ({ cur: c.reps("pullup"), target: 10, unit: " reps" }) },
  { id: "pull20", cat: "Calisthénie", emoji: "🦅", label: "20 tractions", desc: "20 tractions sur une même série.", test: (c) => c.reps("pullup") >= 20, prog: (c) => ({ cur: c.reps("pullup"), target: 20, unit: " reps" }) },
  { id: "dips20", cat: "Calisthénie", emoji: "💠", label: "20 dips", desc: "20 dips sur une même série.", test: (c) => c.reps("dips") >= 20, prog: (c) => ({ cur: c.reps("dips"), target: 20, unit: " reps" }) },
  { id: "push40", cat: "Calisthénie", emoji: "⊟", label: "40 pompes", desc: "40 pompes sur une même série.", test: (c) => c.reps("pushup") >= 40, prog: (c) => ({ cur: c.reps("pushup"), target: 40, unit: " reps" }) },
  { id: "plank3", cat: "Calisthénie", emoji: "🧘", label: "Gainage 3 min", desc: "Tiens un gainage de 180 secondes.", test: (c) => c.secs("plank") >= 180, prog: (c) => ({ cur: c.secs("plank"), target: 180, unit: " s" }) },
];

export function StreakBadges({ history, levelInfo, prs, lifts, bw }) {
  const [sel, setSel] = useState(null);
  const ctx = useMemo(() => {
    const s = computeStreak(history);
    let maxVolume = 0; const exSet = new Set();
    const maxReps = {}; const maxSecs = {};
    history.forEach((se) => {
      let v = 0;
      se.exercises?.forEach((e) => {
        exSet.add(e.key);
        e.sets.forEach((st) => {
          if (isWarmup(st)) return; // l'échauffement ne compte pas
          v += (Number(st.weight) || 0) * (Number(st.reps) || 0);
          const r = Number(st.reps) || 0; if (r > (maxReps[e.key] || 0)) maxReps[e.key] = r;
          const sc = Number(st.secs) || 0; if (sc > (maxSecs[e.key] || 0)) maxSecs[e.key] = sc;
        });
      });
      if (v > maxVolume) maxVolume = v;
    });
    const lift = (k) => Number(lifts?.[k]?.best1RM) || 0;
    return {
      ...s, level: levelInfo?.level || 0, prCount: Object.keys(prs || {}).length,
      maxVolume, distinctEx: exSet.size, bw: Number(bw) || 0,
      lift, rel: (k) => (Number(bw) > 0 ? lift(k) / Number(bw) : 0),
      reps: (k) => maxReps[k] || 0, secs: (k) => maxSecs[k] || 0,
    };
  }, [history, levelInfo, prs, lifts, bw]);

  const earned = BADGES.filter((b) => b.test(ctx));
  const cats = [...new Set(BADGES.map((b) => b.cat))];
  const selBadge = BADGES.find((b) => b.id === sel);

  return (
    <>
      <section style={S.card}>
        <div style={S.cardTitle}>Régularité</div>
        <div style={{ display: "flex", gap: 10, marginTop: 10, textAlign: "center" }}>
          <div style={{ flex: 1, background: "var(--inner,#10151d)", borderRadius: 12, padding: "12px 6px" }}>
            <div style={{ fontSize: 26, fontWeight: 900, color: "var(--accent-glow,#ff5c8a)" }}>🔥 {ctx.current}</div>
            <div style={{ fontSize: 11, opacity: 0.6 }}>semaines d'affilée</div>
          </div>
          <div style={{ flex: 1, background: "var(--inner,#10151d)", borderRadius: 12, padding: "12px 6px" }}>
            <div style={{ fontSize: 26, fontWeight: 900 }}>{ctx.weekCount}</div>
            <div style={{ fontSize: 11, opacity: 0.6 }}>séances / 7 j</div>
          </div>
          <div style={{ flex: 1, background: "var(--inner,#10151d)", borderRadius: 12, padding: "12px 6px" }}>
            <div style={{ fontSize: 26, fontWeight: 900 }}>{ctx.best}</div>
            <div style={{ fontSize: 11, opacity: 0.6 }}>record streak</div>
          </div>
        </div>
      </section>

      <section style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <div style={S.cardTitle}>Badges</div>
          <div style={{ fontSize: 12, opacity: 0.55 }}>{earned.length}/{BADGES.length}</div>
        </div>

        {selBadge && (() => {
          const got = selBadge.test(ctx); const p = selBadge.prog ? selBadge.prog(ctx) : null;
          const pct = p && p.target ? Math.min(100, Math.round((p.cur / p.target) * 100)) : (got ? 100 : 0);
          return (
            <div style={{ marginTop: 12, padding: 14, borderRadius: 12, background: "var(--inner,#10151d)", border: `1px solid ${got ? "var(--accent,#e0245e)" : "var(--card-border,#2a3038)"}` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ fontSize: 30, filter: got ? "none" : "grayscale(1)", opacity: got ? 1 : 0.6 }}>{selBadge.emoji}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: 15 }}>{selBadge.label} {got && <span style={{ color: "#4ade80" }}>✓</span>}</div>
                  <div style={{ fontSize: 12, opacity: 0.7, marginTop: 2 }}>{selBadge.desc}</div>
                </div>
              </div>
              {p && (
                <div style={{ marginTop: 10 }}>
                  <div style={{ height: 8, borderRadius: 99, background: "var(--card,#141921)", overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${pct}%`, background: got ? "#4ade80" : "var(--accent,#e0245e)", transition: ".3s" }} />
                  </div>
                  <div style={{ fontSize: 11.5, opacity: 0.65, marginTop: 5, textAlign: "right" }}>{Math.round(p.cur)}{p.unit} / {p.target}{p.unit}</div>
                </div>
              )}
            </div>
          );
        })()}

        {cats.map((cat) => (
          <div key={cat} style={{ marginTop: 14 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, opacity: 0.5, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>{cat}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
              {BADGES.filter((b) => b.cat === cat).map((b) => {
                const got = b.test(ctx); const isSel = sel === b.id;
                return (
                  <button key={b.id} onClick={() => setSel(isSel ? null : b.id)} style={{
                    textAlign: "center", padding: "10px 4px", borderRadius: 12, cursor: "pointer",
                    background: got ? "var(--inner,#10151d)" : "transparent",
                    border: isSel ? "2px solid var(--accent-glow,#ff5c8a)" : got ? "1px solid var(--accent,#e0245e)" : "1px dashed var(--card-border,#2a3038)",
                    opacity: got ? 1 : 0.45, color: "var(--text,#e8ecf2)",
                  }}>
                    <div style={{ fontSize: 24, filter: got ? "none" : "grayscale(1)" }}>{b.emoji}</div>
                    <div style={{ fontSize: 9.5, fontWeight: 700, marginTop: 4, lineHeight: 1.2 }}>{b.label}</div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <div style={{ fontSize: 11, opacity: 0.45, marginTop: 12, textAlign: "center" }}>Touche un badge pour voir comment le débloquer et ta progression.</div>
      </section>
    </>
  );
}
