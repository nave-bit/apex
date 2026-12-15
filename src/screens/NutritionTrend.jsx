/* --------------- NUTRITION : suivi quotidien (graphique + bilan) --------------- */
import { useMemo, useState } from "react";
import { dailySeries, dayKey } from "../data/foods.js";
import { KCAL_TOLERANCE, zoneOf } from "../data/nutrition.js";
import { S } from "../styles.js";
import { ZONE_COLORS } from "./NutritionCoach.jsx";

const ZONE_LABEL = { zone: "Dans la zone", bas: "En dessous", haut: "Au-dessus" };
const ZONE_ICON = { zone: "✓", bas: "↓", haut: "↑" };
const shortDate = (key, long) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("fr-FR", long ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "short" }).replace(".", "");
};

export function NutritionTrend({ foodLog, targets }) {
  const [days, setDays] = useState(7);
  const [sel, setSel] = useState(null);
  const today = dayKey();
  const series = useMemo(() => dailySeries(foodLog, days, today), [foodLog, days, today]);
  const T = targets.kcal, lo = T * (1 - KCAL_TOLERANCE), hi = T * (1 + KCAL_TOLERANCE);
  const logged = series.filter((d) => d.logged);
  const withZone = series.map((d) => ({ ...d, zone: d.logged ? zoneOf(d.kcal, T) : null }));
  const inZone = withZone.filter((d) => d.zone === "zone").length;
  const avg = (k) => (logged.length ? Math.round(logged.reduce((a, d) => a + d[k], 0) / logged.length) : 0);
  // Série en cours de jours dans la zone (on ignore aujourd'hui s'il n'est pas encore saisi)
  let streak = 0;
  for (let i = withZone.length - 1; i >= 0; i--) {
    const d = withZone[i];
    if (d.day === today && !d.logged) continue;
    if (d.zone === "zone") streak++; else break;
  }

  // Géométrie du graphique (SVG adaptatif)
  const W = 340, H = 190, padL = 34, padR = 6, padT = 10, padB = 22;
  const maxV = Math.max(T * 1.35, ...series.map((d) => d.kcal)) || 1;
  const y = (v) => padT + (H - padT - padB) * (1 - v / maxV);
  const slot = (W - padL - padR) / series.length;
  const bw = Math.max(3, Math.min(26, slot - (days > 7 ? 2 : 10)));
  const ticks = [0, Math.round(T / 2 / 100) * 100, T, Math.round((maxV * 0.95) / 500) * 500].filter((v, i, a) => v <= maxV && a.indexOf(v) === i && (v === T || Math.abs(v - T) > maxV * 0.12));
  const picked = sel != null ? withZone[sel] : null;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
      <section style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div style={S.cardTitle}>Calories par jour</div>
          <div style={{ display: "flex", gap: 6 }}>
            {[[7, "7 j"], [30, "30 j"]].map(([n, l]) => <button key={n} type="button" onClick={() => { setDays(n); setSel(null); }} style={{ ...S.periodBtn, flex: "0 0 auto", minWidth: 48, ...(days === n ? S.periodBtnOn : {}) }}>{l}</button>)}
          </div>
        </div>
        <div style={{ fontSize: 11.5, opacity: 0.55, marginTop: 2 }}>Zone visée : {Math.round(lo)} – {Math.round(hi)} kcal (objectif {T} ±{Math.round(KCAL_TOLERANCE * 100)} %)</div>

        {/* Détail du jour touché */}
        <div style={{ minHeight: 38, marginTop: 10, fontSize: 12.5 }} aria-live="polite">
          {picked ? (
            <div>
              <b style={{ textTransform: "capitalize" }}>{shortDate(picked.day, true)}</b>
              <div style={{ opacity: 0.75 }}>
                {picked.logged ? <>{picked.kcal} kcal · P {picked.p} · G {picked.c} · L {picked.f} — <span style={{ fontWeight: 700 }}>{ZONE_ICON[picked.zone]} {ZONE_LABEL[picked.zone]}</span></> : "Aucun repas saisi"}
              </div>
            </div>
          ) : <div style={{ opacity: 0.5 }}>Touche une barre pour voir le détail du jour.</div>}
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Calories des ${days} derniers jours, ${inZone} jours dans la zone sur ${logged.length} saisis`} style={{ display: "block", touchAction: "manipulation" }}>
          {/* zone visée */}
          <rect x={padL} y={y(hi)} width={W - padL - padR} height={y(lo) - y(hi)} fill={ZONE_COLORS.zone} opacity={0.13} />
          {ticks.map((v) => (
            <g key={v}>
              <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} stroke="currentColor" strokeOpacity={v === T ? 0.55 : 0.1} strokeDasharray={v === T ? "4 3" : undefined} />
              <text x={padL - 4} y={y(v) + 3} textAnchor="end" fontSize="9" fill="currentColor" opacity={0.55}>{v}</text>
            </g>
          ))}
          {withZone.map((d, i) => {
            const cx = padL + slot * i + slot / 2;
            const h = Math.max(0, y(0) - y(d.kcal));
            const showLabel = days === 7 || i % 5 === (days - 1) % 5;
            return (
              <g key={d.day} onClick={() => setSel(sel === i ? null : i)} onMouseEnter={() => setSel(i)} style={{ cursor: "pointer" }}>
                <rect x={padL + slot * i} y={padT} width={slot} height={H - padT - padB + 2} fill="transparent" />
                {d.logged
                  ? <path d={`M${cx - bw / 2},${y(0)} v${-Math.max(0, h - Math.min(4, h))} q0,${-Math.min(4, h)} ${Math.min(4, bw / 2)},${-Math.min(4, h)} h${bw - 2 * Math.min(4, bw / 2)} q${Math.min(4, bw / 2)},0 ${Math.min(4, bw / 2)},${Math.min(4, h)} v${Math.max(0, h - Math.min(4, h))} z`}
                          fill={ZONE_COLORS[d.zone]} opacity={sel == null || sel === i ? 1 : 0.45} />
                  : <circle cx={cx} cy={y(0) - 3} r={2} fill="currentColor" opacity={0.25} />}
                {showLabel && <text x={cx} y={H - 7} textAnchor="middle" fontSize="9" fill="currentColor" opacity={d.day === today ? 0.9 : 0.5} fontWeight={d.day === today ? 700 : 400}>{days === 7 ? shortDate(d.day) : Number(d.day.slice(8))}</text>}
              </g>
            );
          })}
        </svg>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 11, opacity: 0.75, marginTop: 6 }}>
          {Object.keys(ZONE_LABEL).map((k) => <span key={k}><span style={{ display: "inline-block", width: 9, height: 9, borderRadius: 3, background: ZONE_COLORS[k], marginRight: 5 }} />{ZONE_ICON[k]} {ZONE_LABEL[k]}</span>)}
          <span><span style={{ display: "inline-block", width: 12, borderTop: "1.5px dashed currentColor", marginRight: 5, verticalAlign: "middle" }} />Objectif</span>
        </div>
      </section>

      <section style={S.card}>
        <div style={S.cardTitle}>Bilan sur {days} jours</div>
        {logged.length === 0 ? <div style={{ fontSize: 13, opacity: 0.6, marginTop: 6 }}>Pas encore de repas saisis sur cette période. Ajoute ce que tu manges dans « Aujourd'hui ».</div> : (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8, marginTop: 10, textAlign: "center" }}>
              {[[`${inZone}/${logged.length}`, "jours dans la zone"], [avg("kcal"), "kcal en moyenne"], [`${streak} j`, "série dans la zone"]].map(([v, l]) => (
                <div key={l} style={{ background: "var(--inner,#0e1218)", borderRadius: 12, padding: "10px 4px" }}>
                  <div style={{ fontWeight: 800, fontSize: 19 }}>{v}</div><div style={{ fontSize: 10.5, opacity: 0.55 }}>{l}</div>
                </div>
              ))}
            </div>
            <div style={{ display: "grid", gap: 8, marginTop: 14 }}>
              {[["Protéines", avg("p"), targets.protein, "#e0245e"], ["Glucides", avg("c"), targets.carbs, "#27a3a3"], ["Lipides", avg("f"), targets.fat, "#c9a227"]].map(([l, v, t, c]) => (
                <div key={l}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}><span>{l} (moyenne)</span><span><b>{v} g</b><span style={{ opacity: 0.5 }}> / {t} g</span></span></div>
                  <div style={{ height: 6, borderRadius: 99, background: "var(--field,#0e1218)", overflow: "hidden", marginTop: 4 }}><div style={{ width: `${Math.min(100, (v / (t || 1)) * 100)}%`, height: "100%", background: c }} /></div>
                </div>
              ))}
            </div>
            <div style={{ fontSize: 11, opacity: 0.45, marginTop: 10 }}>Les jours sans saisie ne comptent pas. Comparaison faite avec ton objectif actuel.</div>
          </>
        )}
      </section>
    </div>
  );
}
