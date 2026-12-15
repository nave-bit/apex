// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { sessionCounts, globalRank, globalScore } from "./engine.js";
import { createContext, useContext } from "react";
import { rankImg, rankImgFilter } from "../assets/rankImages.js";
import { ProgressBar } from "../components/widgets.jsx";
import { EXERCISES, MUSCLES, muscleLabel } from "../data/exercises.jsx";
import { TIERS, scoreToRank } from "../data/tiers.js";
import { perfToScore } from "../lib/helpers.jsx";
import { S } from "../styles.js";

/* ===================== SYSTÈME DE RANGS (v3) ==========================
   Logique dans src/ranks/ (défis de passage). Ici : contexte pour ouvrir la
   fiche détaillée et afficher les défis depuis n'importe quel badge. */

/* Calcule tous les rangs à partir des records (lifts) et de l'historique :
   - levels : rang (niveau) de chaque exercice renseigné ;
   - muscleScores : rang par muscle (moyenne pondérée des exos), 0 = Non classé ;
   - g / score : rang global (nombre d'exos au niveau de chaque rang). */
export function computeRankState(lifts, history, bw, ctx) {
  const counts = sessionCounts(history);
  const levels = [];
  const acc = {}; MUSCLES.forEach((m) => (acc[m.key] = { sum: 0, w: 0 }));
  EXERCISES.forEach((ex) => {
    if (ex.custom) return; // exo perso : ne compte pas dans les rangs
    const rec = lifts?.[ex.key]; if (!rec?.best1RM || !bw) return;
    const sc = perfToScore(ex, rec.best1RM, bw);
    levels.push({ exKey: ex.key, name: ex.name, primary: ex.primary, tierIdx: scoreToRank(sc).tierIdx, score: sc });
    Object.entries(ex.muscles).forEach(([mk, w]) => { if (acc[mk]) { acc[mk].sum += sc * w; acc[mk].w += w; } });
  });
  const g = globalRank(levels, counts, ctx);
  const raw = {}, muscleScores = {};
  MUSCLES.forEach((m) => {
    raw[m.key] = acc[m.key].w > 0 ? acc[m.key].sum / acc[m.key].w : 0;
    muscleScores[m.key] = g.eligibility.muscles[m.key]?.ok ? raw[m.key] : 0;
  });
  const rv = Object.values(raw).filter((x) => x > 0);
  return { g, score: globalScore(g, ctx), muscleScores, levels, legacyOverall: rv.length ? rv.reduce((x, y) => x + y, 0) / rv.length : 0 };
}

export const RankCtx = createContext(null);
const fmtDateFR = (iso) => { try { return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }); } catch { return ""; } };

/* Génère une image partageable du rang (canvas) puis la partage ou la télécharge. */
async function shareRankImage(tier, sub, name) {
  try {
    const S2 = 1080; const cv = document.createElement("canvas");
    cv.width = S2; cv.height = S2; const g = cv.getContext("2d");
    const grd = g.createRadialGradient(S2/2, S2*0.42, 40, S2/2, S2*0.42, S2*0.75);
    grd.addColorStop(0, tier.color + "55"); grd.addColorStop(1, "#0b0e13");
    g.fillStyle = "#0b0e13"; g.fillRect(0, 0, S2, S2);
    g.fillStyle = grd; g.fillRect(0, 0, S2, S2);
    // charge l'emblème, mais ne bloque jamais indéfiniment (5 s max)
    const img = new Image();
    const loaded = await new Promise((res) => {
      const done = (ok) => res(ok);
      img.onload = () => done(true); img.onerror = () => done(false);
      setTimeout(() => done(false), 5000);
      img.src = rankImg(tier.key, sub || 3);
    });
    const d = S2 * 0.52;
    if (loaded) g.drawImage(img, (S2 - d) / 2, S2 * 0.13, d, d);
    g.textAlign = "center";
    g.fillStyle = tier.glow; g.font = "900 96px Inter, Arial, sans-serif";
    g.fillText(`${tier.label}${sub ? " " + sub : ""}`, S2 / 2, S2 * 0.76);
    g.fillStyle = "#cdd4de"; g.font = "italic 34px Inter, Arial, sans-serif";
    const words = (tier.motto || "").split(" "); let line = "", y = S2 * 0.82;
    for (const w of words) {
      if (g.measureText(line + w).width > S2 * 0.8) { g.fillText(line.trim(), S2 / 2, y); line = ""; y += 46; }
      line += w + " ";
    }
    if (line.trim()) g.fillText(line.trim(), S2 / 2, y);
    g.fillStyle = "#ffffff"; g.font = "900 44px Inter, Arial, sans-serif";
    g.fillText("APEX", S2 / 2, S2 * 0.95);
    if (name) { g.fillStyle = "#8a92a0"; g.font = "30px Inter, Arial, sans-serif"; g.fillText(name, S2 / 2, S2 * 0.90); }
    const blob = await new Promise((res) => cv.toBlob(res, "image/png"));
    const file = new File([blob], `apex-${tier.key}.png`, { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: `Rang ${tier.label}`, text: `Mon rang APEX : ${tier.label}` });
      return "shared";
    }
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = url; a.download = `apex-${tier.key}.png`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return "downloaded";
  } catch { return "error"; }
}

/* Fiche détaillée d'un rang : emblème en grand, devise, progression, navigation. */
export function RankDetailModal({ tierIdx, muscleKey, onClose, onNav, unlockedIdx, rankDates, muscleScores, overall, lifts, bw, profile, flash }) {
  const rankCtx = useContext(RankCtx);
  const tier = TIERS[tierIdx];
  const locked = tierIdx > unlockedIdx;
  const curScore = muscleKey ? (muscleScores[muscleKey] || 0) : overall;
  const cur = scoreToRank(curScore);
  const isCurrent = cur.tierIdx === tierIdx && curScore > 0;
  const gotDate = rankDates[tier.key];


  return (
    <div style={{ ...S.overlay, alignItems: "center", justifyContent: "center", zIndex: 400, padding: 16 }} onClick={onClose}>
      <div style={{ ...S.card, width: "100%", maxWidth: 400, maxHeight: "92vh", overflowY: "auto", textAlign: "center",
                    animation: "popIn .3s cubic-bezier(.2,1.2,.4,1)", position: "relative" }} onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} aria-label="Fermer" style={{ position: "absolute", top: 10, right: 12, background: "transparent", border: "none",
                 color: "var(--muted-2,#8a92a0)", fontSize: 24, cursor: "pointer", lineHeight: 1, padding: 4 }}>×</button>

        {/* navigation entre rangs */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <button disabled={tierIdx === 0} onClick={() => onNav(tierIdx - 1)} aria-label="Rang précédent"
                  style={{ ...S.navArrow, opacity: tierIdx === 0 ? 0.25 : 1 }}>‹</button>
          <div style={{ flex: 1 }}>
            <div style={{ position: "relative", width: 168, height: 168, margin: "0 auto",
                          animation: locked ? "none" : "float 4s ease-in-out infinite" }}>
              <img src={rankImg(tier.key, isCurrent ? cur.sub : tierIdx < cur.tierIdx ? 3 : 1)} alt={tier.label} draggable={false}
                   style={{ width: "100%", height: "100%", objectFit: "contain",
                            filter: locked ? "grayscale(1) brightness(.45) contrast(.85)" : `${rankImgFilter(tier.key)} drop-shadow(0 0 22px ${tier.glow}77)` }} />
              {locked && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 46 }}>🔒</div>}
            </div>
          </div>
          <button disabled={tierIdx === TIERS.length - 1} onClick={() => onNav(tierIdx + 1)} aria-label="Rang suivant"
                  style={{ ...S.navArrow, opacity: tierIdx === TIERS.length - 1 ? 0.25 : 1 }}>›</button>
        </div>

        <div style={{ fontSize: 27, fontWeight: 900, color: locked ? "var(--muted-2,#8a92a0)" : tier.glow, marginTop: 6, lineHeight: 1.1 }}>
          {tier.label}{isCurrent ? ` ${cur.sub}` : ""}
        </div>
        {muscleKey && <div style={{ fontSize: 12, opacity: 0.6, marginTop: 2 }}>Rang · {muscleLabel(muscleKey)}</div>}
        <div style={{ fontSize: 13.5, opacity: 0.8, fontStyle: "italic", marginTop: 8, lineHeight: 1.5, padding: "0 6px" }}>{tier.motto}</div>

        {/* statut */}
        <div style={{ marginTop: 12, ...S.exoInner, padding: "10px 12px", fontSize: 12.5 }}>
          {locked ? <span style={{ opacity: 0.75 }}>🔒 Rang verrouillé — pas encore atteint.</span>
            : gotDate ? <span>🏅 Débloqué le <b>{fmtDateFR(gotDate)}</b></span>
            : <span>🏅 Rang débloqué</span>}
        </div>

        {/* progression si c'est ton rang actuel */}
        {isCurrent && (
          <div style={{ marginTop: 12, textAlign: "left" }}>
            <div style={{ ...S.miniLabel, marginBottom: 6 }}>Progression dans ce rang</div>
            <ProgressBar value={cur.within} color={tier.glow} />
            <div style={{ fontSize: 11.5, opacity: 0.6, marginTop: 5 }}>
              Palier {cur.sub}/3 · {Math.round(cur.within * 100)}% vers {cur.sub < 3 ? `${tier.label} ${cur.sub + 1}` : (TIERS[tierIdx + 1]?.label || "le sommet")}
            </div>
          </div>
        )}

        {/* comment progresser : via la page « Progression du rang » (bouton ci-dessous) */}

        {rankCtx?.openRankPage && (
          <button style={{ ...S.btnPrimary, width: "100%", marginTop: 14, padding: 14, fontSize: 15,
                           background: "linear-gradient(135deg, #7c3aed, #a78bfa)", boxShadow: "0 8px 22px -8px #7c3aed" }}
                  onClick={() => rankCtx.openRankPage()}>
            📈 Progression du rang
          </button>
        )}
        {!locked && (
          <button style={{ ...S.btnGhost, width: "100%", marginTop: 10 }}
                  onClick={async () => { const r = await shareRankImage(tier, isCurrent ? cur.sub : 0, profile?.name); flash && flash(r === "shared" ? "Partagé ✓" : r === "downloaded" ? "Image enregistrée ✓" : "Partage indisponible"); }}>
            📤 Partager mon rang
          </button>
        )}
      </div>
    </div>
  );
}

export function RankBadge({ score, size = 64, locked = false, muscleKey = null, tierIdxOverride = null, clickable = true, sub: subOverride = null }) {
  const ctx = useContext(RankCtx);
  const { tier, tierIdx, sub: scoreSub } = scoreToRank(score);
  const idx = tierIdxOverride != null ? tierIdxOverride : tierIdx;
  const sub = subOverride != null ? subOverride : (tierIdxOverride != null && tierIdxOverride !== tierIdx ? 1 : scoreSub);
  const t = TIERS[idx] || tier;
  const glow = Math.max(2, size * 0.10);
  const canClick = clickable && ctx;
  return (
    <div
      role={canClick ? "button" : undefined}
      tabIndex={canClick ? 0 : undefined}
      onClick={canClick ? (e) => { e.stopPropagation(); ctx.openRank(idx, muscleKey); } : undefined}
      onKeyDown={canClick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ctx.openRank(idx, muscleKey); } } : undefined}
      title={locked ? `${t.label} — verrouillé` : `${t.label} — ${t.motto}`}
      style={{ position: "relative", width: size, height: size, flexShrink: 0, lineHeight: 0,
               display: "flex", alignItems: "center", justifyContent: "center",
               cursor: canClick ? "pointer" : "default", transition: "transform .15s",
               WebkitTapHighlightColor: "transparent" }}
      onMouseDown={canClick ? (e) => (e.currentTarget.style.transform = "scale(.93)") : undefined}
      onMouseUp={canClick ? (e) => (e.currentTarget.style.transform = "scale(1)") : undefined}
      onMouseLeave={canClick ? (e) => (e.currentTarget.style.transform = "scale(1)") : undefined}
    >
      <img src={rankImg(t.key, sub)} alt={`${t.label} ${sub}`} draggable={false}
           style={{ width: "100%", height: "100%", objectFit: "contain", display: "block",
                    filter: locked ? "grayscale(1) brightness(.42) contrast(.9)" : `${rankImgFilter(t.key)} drop-shadow(0 0 ${glow.toFixed(1)}px ${t.glow}66)` }} />
      {locked && (
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: Math.max(11, size * 0.30), filter: "drop-shadow(0 1px 2px rgba(0,0,0,.6))" }}>🔒</div>
      )}
    </div>
  );
}
/* Badge « Non classé » : remplace l'emblème verrouillé pour un exercice ou un muscle sans rang. */
export function UnrankedBadge({ size = 40, title = "Non classé" }) {
  return (
    <div title={title} aria-label={title}
      style={{ width: size, height: size, flexShrink: 0, borderRadius: "50%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
               border: `${Math.max(1.5, size * 0.045)}px dashed color-mix(in srgb, var(--muted-2,#8a92a0) 70%, transparent)`,
               background: "color-mix(in srgb, var(--muted-2,#8a92a0) 10%, transparent)", color: "var(--muted-2,#8a92a0)", lineHeight: 1 }}>
      <span style={{ fontSize: Math.max(9, size * 0.32), fontWeight: 900, letterSpacing: 0.5 }}>NC</span>
    </div>
  );
}
