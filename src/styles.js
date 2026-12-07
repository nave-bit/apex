// Extrait de src/App.jsx (découpage automatique — logique inchangée).


/* ----------------------------- STYLES --------------------------------- */
export const S = {
  subTab: { padding: "8px 14px", borderRadius: 8, border: "1px solid var(--border,#2a313d)", background: "var(--field,#0e1218)", color: "var(--muted-2,#8a92a0)", fontWeight: 600, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0 },
  subTabOn: { background: "var(--ghost,#1c2230)", color: "var(--text,#fff)", borderColor: "var(--accent,#e0245e)", fontWeight: 700 },
  periodBtn: { flex: 1, minWidth: 56, padding: "7px 8px", borderRadius: 8, border: "1px solid var(--border,#2a313d)", background: "var(--field,#0e1218)", color: "var(--muted-2,#8a92a0)", fontWeight: 600, fontSize: 12.5, cursor: "pointer" },
  periodBtnOn: { background: "var(--accent,#e0245e)", color: "#fff", borderColor: "var(--accent,#e0245e)" },
  levelPill: { display: "flex", alignItems: "center", gap: 6, background: "var(--ghost,#161b22)", padding: "6px 14px", borderRadius: 99, border: "1px solid #2a3140" },
  levelBadge: { width: 70, height: 70, borderRadius: 16, background: "var(--field,#0e1218)", border: "1px solid #2a3140", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  obLabel: { fontSize: 11, opacity: 0.55, display: "block", marginBottom: 5, marginTop: 2 },
  app: { maxWidth: 560, margin: "0 auto", minHeight: "100dvh", overflowX: "clip", background: "var(--bg,#0d1015)", color: "var(--text,#e8ecf2)", fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", display: "flex", flexDirection: "column" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "calc(10px + env(safe-area-inset-top)) 16px 10px", position: "sticky", top: 0, zIndex: 10, background: "var(--header-grad, linear-gradient(180deg, #0d1015 70%, rgba(13,16,21,0)))", backdropFilter: "saturate(1.4) blur(10px)", WebkitBackdropFilter: "saturate(1.4) blur(10px)" },
  logo: { fontSize: 20, fontWeight: 900, letterSpacing: 2.5 },
  tagline: { fontSize: 11, opacity: 0.4, letterSpacing: 1, textTransform: "uppercase" },
  bwPill: { display: "flex", alignItems: "center", gap: 6, background: "var(--ghost,#161b22)", padding: "6px 12px", borderRadius: 99, border: "1px solid #232833" },
  bwInput: { width: 48, background: "transparent", border: "none", color: "var(--text,#fff)", fontWeight: 700, fontSize: 15, textAlign: "right", outline: "none" },
  tabs: { display: "flex", gap: 2, margin: "0 14px 10px", padding: 4, overflowX: "auto", background: "var(--ghost,#1c2230)", border: "1px solid var(--card-border,#1f2530)", borderRadius: 14 },
  tab: { flex: 1, flexShrink: 0, padding: "9px 12px", borderRadius: 10, border: "none", background: "transparent", color: "var(--muted-2,#8a92a0)", fontSize: 13.5, fontWeight: 700, cursor: "pointer", transition: "background .2s, color .2s", whiteSpace: "nowrap" },
  tabActive: { background: "var(--card,#141921)", color: "var(--accent,#e0245e)", boxShadow: "0 1px 2px rgba(0,0,0,.08), 0 4px 12px rgba(0,0,0,.08)" },
  main: { flex: 1, padding: "6px 14px 24px" },
  resumeBar: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, width: "calc(100% - 28px)", margin: "0 14px 8px", padding: "11px 14px", borderRadius: 12, border: "1px solid #3a6d4e", background: "linear-gradient(90deg, rgba(46,160,90,0.22), rgba(46,160,90,0.10))", color: "#eafff1", fontWeight: 700, fontSize: 13.5, cursor: "pointer", textAlign: "left", animation: "fadeIn .3s" },
  footer: { padding: "16px 18px calc(96px + env(safe-area-inset-bottom))", fontSize: 11, opacity: 0.35, lineHeight: 1.5, textAlign: "center" },
  card: { background: "var(--card,#141921)", border: "1px solid var(--card-border,#1f2530)", borderRadius: 20, padding: 18, boxShadow: "var(--shadow,none)" },
  heroCard: { background: "radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, var(--accent,#e0245e) 14%, var(--card,#141921)) 0%, var(--card,#141921) 55%)", border: "1px solid var(--card-border,#2a3140)" },
  cardTitle: { fontWeight: 700, fontSize: 15, marginBottom: 4 },
  miniLabel: { fontSize: 11, letterSpacing: 1, opacity: 0.5, textTransform: "uppercase", fontWeight: 600 },
  muscleDot: { width: 10, height: 10, borderRadius: 99, background: "var(--accent,#e0245e)", boxShadow: "0 0 8px #e0245e" },
  exoInner: { background: "var(--inner,#10151d)", border: "1px solid var(--card-border,#1c222d)", borderRadius: 14, padding: 12, transition: "border-color .2s" },
  exoIcon: { width: 44, height: 44, borderRadius: 12, background: "var(--ghost,#1c2230)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, color: "#ff5c8a", flexShrink: 0 },
  chip: { background: "var(--ghost,#1c2230)", padding: "4px 10px", borderRadius: 99, fontSize: 12, color: "var(--muted,#cdd4de)" },
  tipList: { margin: "8px 0 0", padding: 0, listStyle: "none", display: "grid", gap: 7 },
  tipItem: { fontSize: 13.5, lineHeight: 1.45, paddingLeft: 18, position: "relative", opacity: 0.85 },
  input: { width: "100%", boxSizing: "border-box", background: "var(--field,#0e1218)", border: "1px solid var(--border,#2a313d)", borderRadius: 12, padding: "10px 12px", color: "var(--text,#fff)", fontSize: 16, outline: "none" },
  logInput: { flex: 1, minWidth: 0, width: "100%", boxSizing: "border-box", background: "var(--field,#0e1218)", border: "1px solid var(--border,#2a313d)", borderRadius: 10, padding: "10px 4px", height: 44, color: "var(--text,#fff)", fontSize: 16, fontWeight: 700, outline: "none", textAlign: "center", fontVariantNumeric: "tabular-nums" },
  logDone: { borderColor: "#2e7d4f", background: "var(--ok-bg,#10201a)" },
  logPR: { borderColor: "#c9a227", background: "var(--pr-bg,#1f1c10)" },
  previewBox: { marginTop: 12, background: "var(--field,#0e1218)", borderRadius: 10, padding: "10px 12px", fontSize: 13.5 },
  suggBox: { background: "var(--ok-bg,#10201a)", border: "1px solid var(--ok-border,#1d3b2c)", borderRadius: 8, padding: "8px 10px", fontSize: 12.5, color: "var(--ok-text,#8fe0b0)" },
  btnPrimary: { background: "linear-gradient(135deg, var(--accent,#e0245e), var(--accent-glow,#ff5c8a))", color: "#fff", border: "none", borderRadius: 12, padding: "10px 18px", fontWeight: 800, fontSize: 14, cursor: "pointer", whiteSpace: "nowrap", boxShadow: "0 6px 18px -6px var(--accent,#e0245e)", letterSpacing: 0.2 },
  btnGhost: { background: "var(--ghost,#1c2230)", color: "var(--muted,#cdd4de)", border: "1px solid var(--border,#2a313d)", borderRadius: 12, padding: "10px 14px", fontWeight: 600, fontSize: 13.5, cursor: "pointer", whiteSpace: "nowrap" },
  stepBtn: { width: 30, height: 30, borderRadius: 8, border: "1px solid var(--border,#2a313d)", background: "var(--ghost,#1c2230)", color: "var(--text,#fff)", fontSize: 18, fontWeight: 700, cursor: "pointer", lineHeight: 1 },
  checkBtn: { width: 44, height: 44, borderRadius: 10, border: "1px solid var(--border,#2a313d)", background: "var(--ghost,#1c2230)", color: "var(--muted-2,#4a5160)", fontSize: 16, fontWeight: 800, cursor: "pointer", flexShrink: 0 },
  checkOn: { background: "#2e7d4f", color: "#fff", borderColor: "#2e7d4f" },
  pickRow: { display: "flex", alignItems: "center", gap: 10, background: "var(--inner,#10151d)", border: "1px solid #1c222d", borderRadius: 10, padding: "8px 12px", cursor: "pointer", transition: ".15s" },
  pickRowOn: { borderColor: "var(--accent,#e0245e)", background: "var(--inner,#1a1016)" },
  goalBtn: { flex: 1, minWidth: 0, padding: "10px 6px", borderRadius: 10, border: "1px solid var(--border,#2a313d)", background: "var(--field,#0e1218)", color: "var(--muted-2,#8a92a0)", fontWeight: 600, fontSize: 13, cursor: "pointer", lineHeight: 1.2, textAlign: "center" },
  goalBtnActive: { background: "var(--accent,#e0245e)", color: "#fff", borderColor: "var(--accent,#e0245e)" },
  overlay: { position: "fixed", inset: 0, background: "rgba(6,8,12,.82)", backdropFilter: "blur(4px)", zIndex: 100, display: "flex", justifyContent: "center", alignItems: "flex-end" },
  sheet: { width: "100%", maxWidth: 560, maxHeight: "94dvh", overflowY: "auto", overflowX: "hidden", boxSizing: "border-box", WebkitOverflowScrolling: "touch", overscrollBehavior: "contain", background: "var(--sheet,#0d1015)", borderTopLeftRadius: 26, borderTopRightRadius: 26, border: "1px solid var(--card-border,#232833)", padding: "16px 16px 28px", animation: "slideUp .28s cubic-bezier(.2,.8,.2,1)" },
  chronoBar: { display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--card,#141921)", border: "1px solid var(--card-border,#232833)", boxShadow: "var(--shadow,none)", borderRadius: 16, padding: "12px 16px", marginBottom: 12, position: "sticky", top: 0, zIndex: 5 },
  restMini: { background: "var(--ghost,#1c2230)", border: "1px solid var(--border,#2a313d)", color: "var(--muted,#cdd4de)", borderRadius: 8, padding: "5px 9px", fontSize: 11.5, fontWeight: 700, cursor: "pointer" },
  toast: { position: "fixed", top: 16, left: "50%", transform: "translateX(-50%)", background: "var(--card,#1a1f2b)", border: "1px solid #2a3140", color: "var(--text,#fff)", padding: "10px 18px", borderRadius: 99, fontSize: 13.5, fontWeight: 600, zIndex: 200, boxShadow: "0 8px 24px rgba(0,0,0,.4)", animation: "slideDown .25s ease" },
  moveBtn: { width: 24, height: 18, borderRadius: 5, border: "1px solid var(--border,#2a313d)", background: "var(--ghost,#1c2230)", color: "var(--muted,#cdd4de)", fontSize: 9, fontWeight: 700, cursor: "pointer", lineHeight: 1, padding: 0, display: "flex", alignItems: "center", justifyContent: "center" },
  ytBtn: { background: "var(--ghost,#1c2230)", border: "1px solid var(--border,#2a313d)", color: "#ff6b6b", borderRadius: 8, padding: "6px 9px", fontSize: 12, fontWeight: 800, cursor: "pointer", flexShrink: 0, letterSpacing: 0.3 },
  ytBtnOn: { background: "#ff0000", borderColor: "#ff0000", color: "var(--text,#fff)" },
  ytWrap: { position: "relative", width: "100%", paddingTop: "56.25%", borderRadius: 10, overflow: "hidden", background: "#000", border: "1px solid #232833" },
  ytFrame: { position: "absolute", inset: 0, width: "100%", height: "100%", border: "none" },
  ytLink: { display: "inline-block", marginTop: 6, fontSize: 12, color: "#5ce0e0", textDecoration: "none", fontWeight: 600 },
  delSetBtn: { width: 30, height: 44, borderRadius: 10, border: "none", background: "transparent", color: "var(--muted-2,#8a92a0)", fontSize: 20, fontWeight: 700, cursor: "pointer", flexShrink: 0, lineHeight: 1, padding: 0 },
  navArrow: { width: 34, height: 34, borderRadius: 10, border: "1px solid var(--border,#2a313d)", background: "var(--ghost,#1c2230)", color: "var(--text,#e8ecf2)", fontSize: 22, fontWeight: 800, cursor: "pointer", lineHeight: 1, flexShrink: 0, padding: 0 },
  zoneTag: { fontSize: 11, color: "var(--accent-glow,#ff8fb0)", opacity: 0.9, marginTop: 1, lineHeight: 1.35 },
  noteInput: { width: "100%", boxSizing: "border-box", marginTop: 8, background: "var(--field,#0e1218)", border: "1px solid var(--border,#2a313d)", borderRadius: 8, padding: "8px 10px", color: "var(--muted,#cdd4de)", fontSize: 16, outline: "none", resize: "vertical", fontFamily: "inherit", lineHeight: 1.4 },
  cardPriority: { borderColor: "#e8b13a", boxShadow: "0 0 0 1px #e8b13a, 0 0 18px rgba(232,177,58,.18)" },
  priBanner: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, background: "var(--pri-bg,#1f1c10)", border: "1px solid var(--pri-border,#5a4a1a)", borderRadius: 8, padding: "5px 10px", marginBottom: 10, fontSize: 12, fontWeight: 700, color: "var(--pri-text,#f4d03f)" },
  priPin: { background: "transparent", border: "1px solid var(--pri-border,#5a4a1a)", color: "var(--pri-text,#f4d03f)", borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 600, cursor: "pointer" },
  priSummary: { background: "var(--pri-bg,#1f1c10)", border: "1px solid var(--pri-border,#5a4a1a)", borderRadius: 10, padding: "10px 12px", marginBottom: 12, fontSize: 13, color: "var(--pri-text,#f4d03f)", lineHeight: 1.4 },
  starBtn: { background: "transparent", border: "none", color: "var(--muted-2,#3a3f4a)", fontSize: 20, cursor: "pointer", flexShrink: 0, lineHeight: 1, padding: 2 },
  starOn: { color: "#e8b13a" },
  // --- nouveaux éléments : PD, records, barre de rang, salle, fin de séance ---
  pdBtn: { display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "6px 10px", borderRadius: 10, border: "1px solid var(--border,#2a313d)", background: "var(--ghost,#1c2230)", color: "var(--muted,#cdd4de)", fontSize: 11.5, fontWeight: 800, letterSpacing: 0.4, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0 },
  pdBtnOn: { background: "rgba(56,189,248,.14)", borderColor: "#38bdf8", color: "#0ea5e9" },
  pdTag: { display: "inline-block", padding: "1px 6px", marginRight: 6, borderRadius: 6, background: "rgba(56,189,248,.14)", color: "#0ea5e9", border: "1px solid rgba(56,189,248,.5)", fontSize: 10, fontWeight: 800, letterSpacing: 0.4, flexShrink: 0, lineHeight: 1.5 },
  prChip: { display: "inline-flex", alignItems: "center", gap: 3, padding: "3px 8px", borderRadius: 99, background: "var(--chip-bg,rgba(255,255,255,.05))", border: "1px solid var(--card-border,#1f2530)", fontSize: 11.5, color: "var(--muted,#cdd4de)", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" },
  rankBarBox: { background: "var(--chip-bg,rgba(255,255,255,.04))", border: "1px solid var(--card-border,#1f2530)", borderRadius: 12, padding: "9px 11px" },
  track: { height: 8, background: "var(--track,#1b1f27)", borderRadius: 99, overflow: "hidden", marginTop: 6 },
  trackFill: { height: "100%", borderRadius: 99, transition: "width .6s cubic-bezier(.2,.8,.2,1)" },
  celebBlock: { background: "var(--inner,#10151d)", border: "1px solid var(--card-border,#1f2530)", borderRadius: 14, padding: "12px 14px" },
  // --- refonte : navigation, accueil, fiches ---
  seg: { display: "flex", gap: 2, padding: 4, background: "var(--ghost,#1c2230)", border: "1px solid var(--card-border,#1f2530)", borderRadius: 14, overflowX: "auto" },
  segBtn: { flex: 1, flexShrink: 0, padding: "9px 12px", borderRadius: 10, border: "none", background: "transparent", color: "var(--muted-2,#8a92a0)", fontSize: 13, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" },
  segBtnOn: { background: "var(--card,#141921)", color: "var(--text,#fff)", boxShadow: "0 1px 2px rgba(0,0,0,.08), 0 4px 12px rgba(0,0,0,.08)" },
  bottomNav: { position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 560, zIndex: 50, display: "flex", justifyContent: "space-around", padding: "8px 6px calc(8px + env(safe-area-inset-bottom))", background: "color-mix(in srgb, var(--card,#141921) 88%, transparent)", backdropFilter: "saturate(1.6) blur(16px)", WebkitBackdropFilter: "saturate(1.6) blur(16px)", borderTop: "1px solid var(--card-border,#1f2530)", boxSizing: "border-box" },
  bottomBtn: { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3, background: "transparent", border: "none", color: "var(--muted-2,#8a92a0)", fontSize: 10.5, fontWeight: 700, cursor: "pointer", padding: "4px 0", borderRadius: 12 },
  bottomBtnOn: { color: "var(--accent,#e0245e)" },
  navDot: { position: "absolute", top: -5, right: -9, minWidth: 16, height: 16, padding: "0 4px", boxSizing: "border-box", borderRadius: 99, background: "#f59e0b", color: "#fff", fontSize: 9.5, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center", lineHeight: 1 },
  levelChip: { flexShrink: 0, display: "flex", alignItems: "baseline", gap: 4, padding: "4px 10px", borderRadius: 10, background: "rgba(255,181,92,.12)", border: "1px solid rgba(255,181,92,.35)", fontSize: 10, fontWeight: 800, color: "#d98a2b" },
  statGrid: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginTop: 12 },
  statTile: { background: "var(--inner,#10151d)", border: "1px solid var(--card-border,#1f2530)", borderRadius: 14, padding: "10px 8px", textAlign: "center", minWidth: 0 },
  statVal: { fontWeight: 900, fontSize: 16, lineHeight: 1.15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontVariantNumeric: "tabular-nums" },
  statLbl: { fontSize: 10.5, opacity: 0.6, marginTop: 3, lineHeight: 1.25 },
  alertCard: { borderColor: "#f59e0b", background: "color-mix(in srgb, #f59e0b 9%, var(--card,#141921))" },
  alertRow: { display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 12px", borderRadius: 12, border: "1px solid var(--card-border,#1f2530)", background: "var(--card,#141921)", color: "var(--text,#fff)", fontSize: 13, cursor: "pointer" },
  anomBox: { background: "color-mix(in srgb, #f59e0b 12%, var(--card,#141921))", border: "1px solid color-mix(in srgb, #f59e0b 55%, transparent)", color: "var(--text,#fff)", borderRadius: 12, padding: "10px 12px", marginBottom: 10 },
  badRow: { background: "color-mix(in srgb, #f59e0b 12%, transparent)", border: "1px solid color-mix(in srgb, #f59e0b 45%, transparent)", borderRadius: 12, padding: 6, margin: "0 -6px" },
  warnTag: { marginLeft: 6, padding: "1px 6px", borderRadius: 6, background: "rgba(245,158,11,.15)", color: "#d97706", fontSize: 10.5, fontWeight: 800 },
  linkBtn: { background: "transparent", border: "none", color: "var(--accent,#e0245e)", fontWeight: 700, fontSize: 13, cursor: "pointer", padding: 4 },
  bestRow: { display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "8px 10px", borderRadius: 12, border: "1px solid var(--card-border,#1f2530)", background: "var(--inner,#10151d)", color: "var(--text,#fff)", cursor: "pointer" },
  sheetHandle: { width: 42, height: 5, borderRadius: 99, background: "var(--border,#2a313d)", margin: "0 auto 12px" },
  closeBtn: { width: 36, height: 36, borderRadius: 99, border: "1px solid var(--border,#2a313d)", background: "var(--ghost,#1c2230)", color: "var(--muted,#cdd4de)", fontSize: 15, fontWeight: 800, cursor: "pointer", flexShrink: 0 },
  bestBox: { display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", borderRadius: 14, background: "linear-gradient(135deg, rgba(232,177,58,.16), rgba(232,177,58,.05))", border: "1px solid rgba(232,177,58,.45)" },
  perfRow: { padding: "10px 12px", borderRadius: 12, border: "1px solid var(--card-border,#1f2530)", background: "var(--inner,#10151d)", cursor: "pointer", transition: "border-color .15s" },
  perfRowOn: { borderColor: "var(--accent,#e0245e)" },
  suggNote: { fontSize: 12.5, marginTop: 8, lineHeight: 1.4, color: "var(--text,#fff)", opacity: 0.9 },
  inlineLink: { background: "none", border: "none", color: "var(--accent,#e0245e)", fontWeight: 700, fontSize: 12.5, cursor: "pointer", padding: "0 0 0 6px", textDecoration: "underline" },
  logPre: { color: "var(--muted-2,#8a92a0)", fontWeight: 500, borderStyle: "dashed" },
  bumpBox: { background: "rgba(14,165,233,.10)", borderColor: "rgba(14,165,233,.45)", color: "#0284c7", fontWeight: 600 },
  stagBox: { background: "color-mix(in srgb, #f59e0b 10%, transparent)", border: "1px solid color-mix(in srgb, #f59e0b 45%, transparent)", borderRadius: 8, padding: "8px 10px", fontSize: 12.5, lineHeight: 1.4 },
  ssCard: { borderLeft: "4px solid #8b5cf6" },
  ssLabel: { fontSize: 11.5, fontWeight: 800, color: "#7c3aed", marginBottom: 8, letterSpacing: 0.2 },
  nudgeBar: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, padding: "8px", margin: "2px 0 4px", borderRadius: 12, background: "var(--inner,#10151d)", border: "1px solid var(--card-border,#1f2530)" },
  nudgeGroup: { display: "flex", alignItems: "center", gap: 4, flex: 1, minWidth: 0 },
  nudgeBtn: { flex: 1, minWidth: 0, height: 40, borderRadius: 10, border: "1px solid var(--border,#2a313d)", background: "var(--card,#141921)", color: "var(--text,#fff)", fontSize: 15, fontWeight: 800, cursor: "pointer", fontVariantNumeric: "tabular-nums" },
  nudgeLbl: { fontSize: 11, opacity: 0.55, fontWeight: 700, width: 30, textAlign: "center" },
  platesRow: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 5, width: "100%", fontSize: 12.5 },
  plate: { minWidth: 28, padding: "3px 6px", borderRadius: 6, textAlign: "center", fontWeight: 800, fontSize: 12, background: "#64748b", color: "#fff" },
  barToggle: { marginLeft: "auto", background: "none", border: "1px solid var(--border,#2a313d)", borderRadius: 8, padding: "3px 8px", fontSize: 11.5, fontWeight: 700, color: "var(--muted,#cdd4de)", cursor: "pointer" },
  vsHead: { display: "flex", alignItems: "flex-start", gap: 10, padding: "12px 8px", borderRadius: 14, background: "var(--inner,#10151d)", border: "1px solid var(--card-border,#1f2530)" },
  vsRow: { display: "grid", gridTemplateColumns: "minmax(0,1fr) 72px minmax(0,1fr)", alignItems: "center", gap: 6 },
  vsCell: { display: "flex", alignItems: "center", gap: 5, fontSize: 12.5, fontWeight: 600, minWidth: 0, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", padding: "3px 6px", borderRadius: 8 },
  vsWin: { background: "rgba(34,197,94,.14)", color: "#15803d", fontWeight: 800 },
  meRow: { borderColor: "var(--accent,#e0245e)", background: "color-mix(in srgb, var(--accent,#e0245e) 7%, var(--inner,#10151d))" },
  metricBtn: { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4, padding: "10px 12px", borderRadius: 12, border: "1px solid var(--border,#2a313d)", background: "var(--inner,#10151d)", color: "var(--text,#fff)", fontSize: 12.5, fontWeight: 700, cursor: "pointer", textAlign: "left", lineHeight: 1.25 },
  metricBtnOn: { borderColor: "var(--accent,#e0245e)", background: "color-mix(in srgb, var(--accent,#e0245e) 10%, var(--inner,#10151d))" },
  switch: { width: 42, height: 24, borderRadius: 99, background: "var(--border,#2a313d)", position: "relative", flexShrink: 0, transition: "background .2s" },
  switchOn: { background: "#22c55e" },
  switchKnob: { position: "absolute", top: 3, left: 3, width: 18, height: 18, borderRadius: 99, background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,.3)", transition: "left .2s" },
  switchKnobOn: { left: 21 },
  // --- mobile : séance en cours ---
  logCard: { background: "var(--card,#141921)", border: "1px solid var(--card-border,#1f2530)", borderRadius: 18, padding: 14, boxShadow: "var(--shadow,none)" },
  setGrid: { display: "grid", gridTemplateColumns: "34px minmax(0,1fr) minmax(0,1fr) 44px 30px", gap: 6, alignItems: "center" },
  iconBtn: { width: 40, height: 40, borderRadius: 12, border: "1px solid var(--border,#2a313d)", background: "var(--ghost,#1c2230)", color: "var(--text,#fff)", fontSize: 18, fontWeight: 800, cursor: "pointer", flexShrink: 0, lineHeight: 1, padding: 0 },
  menuRow: { display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10, padding: 8, borderRadius: 12, background: "var(--inner,#10151d)", border: "1px solid var(--card-border,#1f2530)" },
  menuBtn: { flex: "1 1 30%", padding: "9px 6px", borderRadius: 10, border: "1px solid var(--border,#2a313d)", background: "var(--card,#141921)", color: "var(--text,#fff)", fontSize: 12.5, fontWeight: 700, cursor: "pointer" },
  infoToggle: { display: "flex", alignItems: "center", gap: 8, width: "100%", marginTop: 10, padding: "6px 8px", borderRadius: 12, border: "1px solid var(--card-border,#1f2530)", background: "var(--inner,#10151d)", color: "inherit", cursor: "pointer", textAlign: "left" },
  logTop: { position: "sticky", top: -16, zIndex: 6, display: "flex", alignItems: "center", gap: 12, margin: "-16px -16px 12px", padding: "14px 16px 12px", background: "color-mix(in srgb, var(--sheet,#0d1015) 92%, transparent)", backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)", borderBottom: "1px solid var(--card-border,#1f2530)", borderTopLeftRadius: 26, borderTopRightRadius: 26 },
  logBottom: { position: "sticky", bottom: -28, zIndex: 6, margin: "16px -16px 0", padding: "12px 16px calc(14px + env(safe-area-inset-bottom))", background: "linear-gradient(180deg, transparent, var(--sheet,#0d1015) 30%)" },
  chipScroll: { display: "flex", gap: 6, marginTop: 10, overflowX: "auto", paddingBottom: 2, margin: "10px -4px 0", padding: "0 4px 2px", scrollbarWidth: "none" },
  chipBtn: { flexShrink: 0, padding: "7px 12px", borderRadius: 99, border: "1px solid var(--border,#2a313d)", background: "var(--ghost,#1c2230)", color: "var(--muted,#cdd4de)", fontSize: 13, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" },
  chipBtnOn: { background: "var(--accent,#e0245e)", borderColor: "var(--accent,#e0245e)", color: "#fff" },
  gymChip: { display: "inline-flex", alignItems: "center", gap: 4, padding: "5px 11px", borderRadius: 99, background: "var(--chip-bg,rgba(255,255,255,.05))", border: "1px solid var(--card-border,#1f2530)", fontSize: 12.5, fontWeight: 700 },
};
export const KEYFRAMES = `
  /* Rangées de puces : toujours sur plusieurs lignes (rien ne sort de l'écran, sur PC comme sur mobile) */
  .apx-chips { flex-wrap: wrap !important; overflow-x: visible !important; row-gap: 6px; }
  /* Onglets : sur grand écran, retour à la ligne ; sinon défilement (doigt, molette, glisser) */
  @media (min-width: 600px) { .apx-seg { flex-wrap: wrap !important; overflow-x: visible !important; } }
  @keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
  @keyframes fadeIn { from{opacity:0} to{opacity:1} }
  @keyframes popIn { from{opacity:0;transform:scale(.8)} to{opacity:1;transform:scale(1)} }
  @keyframes rankBurst { 0%{opacity:0;transform:scale(.4)} 35%{opacity:1;transform:scale(1.25)} 100%{opacity:0;transform:scale(1.9)} }
  @keyframes rankReveal { 0%{opacity:0;transform:scale(.3) rotate(-14deg);filter:brightness(2.4)} 60%{opacity:1;transform:scale(1.14) rotate(3deg);filter:brightness(1.5)} 100%{opacity:1;transform:scale(1) rotate(0);filter:brightness(1)} }
  @keyframes confettiFall { 0%{transform:translateY(0) rotate(0deg);opacity:1} 100%{transform:translateY(105vh) rotate(540deg);opacity:.7} }
  @keyframes slideUp { from{transform:translateY(40px);opacity:0} to{transform:translateY(0);opacity:1} }
  @keyframes slideDown { from{transform:translate(-50%,-16px);opacity:0} to{transform:translate(-50%,0);opacity:1} }
  ::-webkit-scrollbar { height:0; width:0; }
  input::-webkit-outer-spin-button, input::-webkit-inner-spin-button { -webkit-appearance:none; margin:0; }
  ul li::before { content:"›"; position:absolute; left:4px; color:#e0245e; font-weight:700; }
  button, input, select, textarea { box-sizing: border-box; max-width: 100%; }
  html, body { -webkit-text-size-adjust: 100%; }
  input[type="datetime-local"] { -webkit-appearance: none; appearance: none; min-height: 44px; }
  button { transition: transform .12s ease, filter .15s ease, background .2s, color .2s; font-family: inherit; }
  button:active:not(:disabled) { transform: scale(.97); }
  input, select, textarea { font-family: inherit; transition: border-color .15s, box-shadow .15s; }
  input:focus, select:focus, textarea:focus { border-color: var(--accent,#e0245e) !important; box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent,#e0245e) 18%, transparent); }
`;
