/* ----------------------- JOURNAL ALIMENTAIRE --------------------------
   Base d'aliments courants : valeurs moyennes POUR 100 g (ou 100 ml), arrondies,
   d'après les tables de composition usuelles (Ciqual / étiquettes du commerce).
   k = kcal, p = protéines, c = glucides, f = lipides (g).
   u = portion type facultative : [libellé, grammes]. */

export const MEALS = [
  { key: "petitdej", label: "Petit-déjeuner" },
  { key: "dejeuner", label: "Déjeuner" },
  { key: "collation", label: "Collation" },
  { key: "diner", label: "Dîner" },
];

const F = (id, n, k, p, c, f, u) => ({ id, n, k, p, c, f, ...(u ? { u } : {}) });

export const FOODS = [
  // Viandes, poissons, œufs
  F("poulet", "Blanc de poulet cuit", 150, 31, 0, 2.5),
  F("poulet_cru", "Blanc de poulet cru", 110, 23, 0, 1.5),
  F("dinde", "Escalope de dinde cuite", 140, 30, 0, 2),
  F("cuisse_poulet", "Cuisse de poulet rôtie (sans peau)", 190, 26, 0, 9.5),
  F("steak5", "Steak haché 5 % cuit", 145, 26, 0, 5, ["1 steak", 100]),
  F("steak15", "Steak haché 15 % cuit", 230, 24, 0, 15, ["1 steak", 100]),
  F("boeuf", "Bœuf (rumsteck) cuit", 165, 29, 0, 5.5),
  F("porc", "Filet mignon de porc cuit", 160, 29, 0, 4.5),
  F("jambon", "Jambon blanc", 115, 20, 1, 3.5, ["1 tranche", 40]),
  F("lardons", "Lardons", 270, 15, 0.5, 23),
  F("saumon", "Saumon cuit", 205, 23, 0, 12.5),
  F("saumon_fume", "Saumon fumé", 180, 22, 0.5, 10, ["1 tranche", 25]),
  F("thon", "Thon au naturel (boîte)", 115, 26, 0, 1, ["1 boîte égouttée", 105]),
  F("cabillaud", "Cabillaud cuit", 95, 21, 0, 1),
  F("crevettes", "Crevettes cuites", 100, 22, 0, 1.5),
  F("sardines", "Sardines à l'huile égouttées", 210, 24, 0, 13),
  F("oeuf", "Œuf entier", 140, 12.5, 0.5, 10, ["1 œuf", 55]),
  F("blanc_oeuf", "Blanc d'œuf", 48, 10.5, 0.5, 0.2, ["1 blanc", 33]),
  F("tofu", "Tofu nature", 125, 13, 1.5, 7.5),
  F("tempeh", "Tempeh", 195, 20, 7.5, 11),
  // Produits laitiers
  F("skyr", "Skyr nature", 62, 11, 4, 0.2, ["1 pot", 150]),
  F("fromage_blanc0", "Fromage blanc 0 %", 47, 7.5, 4, 0.1, ["1 pot", 100]),
  F("fromage_blanc3", "Fromage blanc 3 %", 75, 7, 4, 3.2),
  F("yaourt_nature", "Yaourt nature", 60, 4, 5, 2.5, ["1 pot", 125]),
  F("yaourt_grec", "Yaourt grec", 120, 5, 4, 9.5, ["1 pot", 150]),
  F("cottage", "Cottage cheese", 98, 11, 3.5, 4.5),
  F("lait_ecreme", "Lait écrémé", 34, 3.4, 4.8, 0.1, ["1 verre", 250]),
  F("lait_demi", "Lait demi-écrémé", 46, 3.3, 4.8, 1.6, ["1 verre", 250]),
  F("lait_entier", "Lait entier", 64, 3.2, 4.7, 3.6, ["1 verre", 250]),
  F("lait_avoine", "Boisson à l'avoine", 45, 0.5, 7, 1.5, ["1 verre", 250]),
  F("emmental", "Emmental", 380, 28, 0, 29.5, ["1 portion", 30]),
  F("mozzarella", "Mozzarella", 240, 18, 1, 18, ["1 boule", 125]),
  F("feta", "Feta", 265, 15, 1, 22),
  F("parmesan", "Parmesan", 400, 35, 0, 28.5, ["1 c. à soupe râpé", 7]),
  F("camembert", "Camembert", 290, 20, 0.5, 23, ["1 portion", 30]),
  F("beurre", "Beurre", 740, 0.7, 0.7, 82, ["1 noisette", 10]),
  F("creme", "Crème fraîche 30 %", 290, 2.5, 3, 30, ["1 c. à soupe", 15]),
  F("whey", "Whey (protéine en poudre)", 380, 78, 7, 5, ["1 dose", 30]),
  // Féculents et céréales
  F("riz_cuit", "Riz blanc cuit", 130, 2.7, 28, 0.3),
  F("riz_complet_cuit", "Riz complet cuit", 125, 2.8, 25.5, 1),
  F("riz_cru", "Riz blanc cru", 355, 7, 78, 0.6),
  F("pates_cuites", "Pâtes cuites", 150, 5.5, 30, 0.9),
  F("pates_completes", "Pâtes complètes cuites", 145, 6, 27, 1.2),
  F("pates_crues", "Pâtes crues", 355, 12.5, 71, 1.5),
  F("quinoa", "Quinoa cuit", 120, 4.4, 21, 1.9),
  F("semoule", "Semoule cuite", 112, 3.8, 23, 0.2),
  F("boulgour", "Boulgour cuit", 85, 3, 18.5, 0.2),
  F("pdt", "Pommes de terre cuites", 80, 2, 17.5, 0.1),
  F("patate_douce", "Patate douce cuite", 90, 2, 20, 0.2),
  F("frites", "Frites", 290, 3.5, 36, 14.5),
  F("avoine", "Flocons d'avoine", 370, 13.5, 59, 7, ["1 bol", 50]),
  F("muesli", "Muesli", 365, 9.5, 63, 6.5),
  F("granola", "Granola", 450, 9, 62, 17),
  F("corn_flakes", "Corn-flakes", 375, 7.5, 84, 0.9),
  F("pain", "Pain blanc (baguette)", 270, 9, 55, 1.2, ["1/4 de baguette", 60]),
  F("pain_complet", "Pain complet", 245, 9.5, 43, 3, ["1 tranche", 35]),
  F("pain_mie", "Pain de mie", 265, 8, 48, 4, ["1 tranche", 27]),
  F("wrap", "Galette wrap blé", 300, 8.5, 50, 7, ["1 galette", 60]),
  F("lentilles", "Lentilles cuites", 115, 9, 17, 0.5),
  F("pois_chiches", "Pois chiches cuits", 140, 8, 19, 2.5),
  F("haricots_rouges", "Haricots rouges cuits", 115, 8.5, 15, 0.5),
  F("croissant", "Croissant", 420, 8, 45, 22, ["1 croissant", 45]),
  F("pain_choc", "Pain au chocolat", 420, 7.5, 47, 22, ["1 pièce", 60]),
  // Légumes
  F("brocoli", "Brocoli cuit", 30, 2.5, 3, 0.4),
  F("haricots_verts", "Haricots verts cuits", 30, 2, 4, 0.2),
  F("courgette", "Courgette cuite", 18, 1.2, 2.5, 0.3),
  F("epinards", "Épinards cuits", 25, 3, 1.5, 0.5),
  F("carotte", "Carotte", 38, 0.8, 7.5, 0.2, ["1 carotte", 80]),
  F("tomate", "Tomate", 19, 0.8, 3, 0.3, ["1 tomate", 120]),
  F("concombre", "Concombre", 13, 0.6, 2, 0.1),
  F("salade", "Salade verte", 15, 1.3, 1.5, 0.2),
  F("poivron", "Poivron", 28, 1, 5, 0.3),
  F("champignons", "Champignons de Paris", 25, 3, 1, 0.3),
  F("avocat", "Avocat", 205, 2, 2, 20.5, ["1/2 avocat", 75]),
  F("mais", "Maïs doux (boîte)", 105, 3, 18, 1.5),
  F("petits_pois", "Petits pois cuits", 80, 5.5, 10.5, 0.5),
  F("ratatouille", "Ratatouille", 60, 1.2, 5, 3.5),
  // Fruits
  F("banane", "Banane", 90, 1.1, 20, 0.3, ["1 banane", 120]),
  F("pomme", "Pomme", 54, 0.3, 12, 0.2, ["1 pomme", 150]),
  F("orange", "Orange", 45, 0.9, 9, 0.2, ["1 orange", 150]),
  F("kiwi", "Kiwi", 60, 1, 11, 0.5, ["1 kiwi", 75]),
  F("fraises", "Fraises", 33, 0.7, 6, 0.3),
  F("fruits_rouges", "Fruits rouges", 45, 1, 8, 0.3),
  F("raisin", "Raisin", 70, 0.6, 16, 0.2),
  F("ananas", "Ananas", 52, 0.5, 11.5, 0.2),
  F("mangue", "Mangue", 65, 0.6, 14, 0.3),
  F("compote", "Compote sans sucres ajoutés", 60, 0.3, 13, 0.1, ["1 gourde", 90]),
  F("dattes", "Dattes", 285, 2.5, 66, 0.4, ["1 datte", 8]),
  F("jus_orange", "Jus d'orange", 45, 0.7, 9.5, 0.1, ["1 verre", 200]),
  // Oléagineux, matières grasses, sucres
  F("amandes", "Amandes", 615, 25, 7, 53, ["1 poignée", 25]),
  F("noix", "Noix", 700, 15, 7, 68, ["1 poignée", 25]),
  F("cajou", "Noix de cajou", 590, 18, 27, 46),
  F("cacahuetes", "Cacahuètes grillées", 600, 25, 12, 49),
  F("beurre_cacahuete", "Beurre de cacahuète", 610, 25, 13, 50, ["1 c. à soupe", 15]),
  F("huile_olive", "Huile d'olive", 900, 0, 0, 100, ["1 c. à soupe", 10]),
  F("miel", "Miel", 325, 0.4, 81, 0, ["1 c. à café", 7]),
  F("confiture", "Confiture", 245, 0.5, 60, 0.2, ["1 c. à soupe", 20]),
  F("sucre", "Sucre", 400, 0, 100, 0, ["1 morceau", 5]),
  F("chocolat_noir", "Chocolat noir 70 %", 580, 8, 33, 43, ["1 carré", 10]),
  F("chocolat_lait", "Chocolat au lait", 540, 7, 57, 31, ["1 carré", 10]),
  F("pate_tartiner", "Pâte à tartiner chocolat-noisette", 540, 6, 57, 31, ["1 c. à soupe", 15]),
  F("houmous", "Houmous", 290, 7.5, 12, 23, ["1 c. à soupe", 20]),
  F("mayonnaise", "Mayonnaise", 700, 1.5, 2, 76, ["1 c. à soupe", 15]),
  F("ketchup", "Ketchup", 110, 1.2, 25, 0.2, ["1 c. à soupe", 15]),
  // Plats, snacks, boissons
  F("pizza", "Pizza margherita", 250, 10.5, 31, 9, ["1 part", 120]),
  F("burger", "Hamburger (fast-food)", 255, 13, 30, 9, ["1 burger", 110]),
  F("kebab", "Kebab (sandwich)", 225, 12, 21, 10.5, ["1 kebab", 350]),
  F("sushi", "Sushi / maki", 150, 6, 28, 1.5, ["1 pièce", 30]),
  F("lasagnes", "Lasagnes bolognaise", 145, 7.5, 13, 7),
  F("quiche", "Quiche lorraine", 270, 9, 18, 18),
  F("chips", "Chips", 540, 6, 52, 33, ["1 petit paquet", 30]),
  F("biscuits", "Biscuits secs", 460, 7, 70, 16, ["1 biscuit", 8]),
  F("barre_proteinee", "Barre protéinée", 370, 33, 35, 12, ["1 barre", 60]),
  F("barre_cereales", "Barre de céréales", 400, 6, 70, 10, ["1 barre", 25]),
  F("glace", "Glace (crème glacée)", 210, 3.5, 25, 11, ["1 boule", 50]),
  F("soda", "Soda sucré", 42, 0, 10.5, 0, ["1 canette", 330]),
  F("biere", "Bière blonde", 43, 0.4, 3.5, 0, ["1 demi", 250]),
  F("vin", "Vin rouge", 85, 0.1, 2.5, 0, ["1 verre", 125]),
];

/* --------------------------- CALCULS ---------------------------------- */
const r1 = (x) => Math.round(x * 10) / 10;
export const normalize = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/œ/g, "oe").trim();

// Date du jour au format AAAA-MM-JJ, en heure LOCALE (pas UTC : un repas à 0 h 30 compte pour le bon jour).
export function dayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function shiftDay(key, delta) {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + delta));
}

// Recherche sans accents, tous les mots doivent apparaître ; les noms qui commencent par la recherche d'abord.
export function searchFoods(query, foods = FOODS, limit = 12) {
  const q = normalize(query);
  if (!q) return [];
  const words = q.split(/\s+/);
  return foods
    .map((f) => ({ f, n: normalize(f.n) }))
    .filter(({ n }) => words.every((w) => n.includes(w)))
    .sort((a, b) => (b.n.startsWith(q) - a.n.startsWith(q)) || a.n.length - b.n.length)
    .slice(0, limit)
    .map(({ f }) => f);
}

// Valeurs pour une quantité donnée (en grammes) d'un aliment défini pour 100 g.
export function nutrientsFor(food, grams) {
  const g = Math.max(0, Number(grams) || 0), x = g / 100;
  return { kcal: Math.round(food.k * x), p: r1(food.p * x), c: r1(food.c * x), f: r1(food.f * x) };
}

// Entrées visibles d'un jour (les entrées supprimées restent en mémoire pour la synchro, marquées deleted).
export const entriesOf = (log, day) => (Array.isArray(log) ? log : []).filter((e) => e && !e.deleted && e.day === day);

export function sumEntries(entries) {
  const t = entries.reduce((a, e) => ({ kcal: a.kcal + (Number(e.kcal) || 0), p: a.p + (Number(e.p) || 0), c: a.c + (Number(e.c) || 0), f: a.f + (Number(e.f) || 0) }), { kcal: 0, p: 0, c: 0, f: 0 });
  return { kcal: Math.round(t.kcal), p: r1(t.p), c: r1(t.c), f: r1(t.f) };
}

// Ce qu'il reste à manger : positif = il en manque, négatif = dépassé.
export function remaining(targets, totals) {
  return {
    kcal: Math.round(targets.kcal - totals.kcal),
    p: r1(targets.protein - totals.p),
    c: r1(targets.carbs - totals.c),
    f: r1(targets.fat - totals.f),
  };
}

// Derniers aliments utilisés (sans doublon), pour les ajouter en un geste.
export function recentFoods(log, limit = 8) {
  const seen = new Set(), out = [];
  const list = (Array.isArray(log) ? log : []).filter((e) => e && !e.deleted && e.food).sort((a, b) => (b.at || 0) - (a.at || 0));
  for (const e of list) {
    const k = normalize(e.food.n);
    if (seen.has(k)) continue;
    seen.add(k); out.push({ food: e.food, grams: e.grams });
    if (out.length >= limit) break;
  }
  return out;
}

// Ne garde qu'environ un an de journal (suppressions comprises) pour limiter le poids de la synchro.
export function pruneLog(log, today = dayKey(), keepDays = 400) {
  const min = shiftDay(today, -keepDays);
  return (Array.isArray(log) ? log : []).filter((e) => e && typeof e.day === "string" && e.day >= min);
}

/* ------------------------ COACH : DÉPASSEMENT / MANQUE ------------------------ */
// Calories brûlées en cardio un jour donné (entrées cardio datées en ISO).
export function cardioKcalOn(cardio, day) {
  return Math.round((Array.isArray(cardio) ? cardio : []).reduce((a, c) => a + (c && c.date && dayKey(new Date(c.date)) === day ? Number(c.kcal) || 0 : 0), 0));
}

/* Activités pour brûler un excès : kcal = MET × poids (kg) × heures.
   cardio = clé du type cardio de l'appli (pour l'enregistrer en un geste). */
export const BURN_ACTIVITIES = [
  { key: "marche", label: "Marche rapide", icon: "🚶", met: 5.0, cardio: "marche" },
  { key: "course", label: "Course (≈ 10 km/h)", icon: "🏃", met: 9.8, cardio: "course" },
  { key: "velo", label: "Vélo (≈ 20 km/h)", icon: "🚴", met: 8.0, cardio: "velo" },
  { key: "natation", label: "Natation", icon: "🏊", met: 7.0, cardio: "natation" },
  { key: "corde", label: "Corde à sauter", icon: "🪢", met: 11.0 },
  { key: "hiit", label: "Circuit burpees / squats sautés", icon: "🔥", met: 8.0 },
];
export function burnSuggestions(excessKcal, bw) {
  const kg = Number(bw) > 0 ? Number(bw) : 75;
  if (!(excessKcal > 0)) return [];
  return BURN_ACTIVITIES.map((a) => {
    const minutes = Math.max(5, Math.ceil(((excessKcal / (a.met * kg)) * 60) / 5) * 5); // arrondi aux 5 min
    return { ...a, minutes, kcal: Math.round(a.met * kg * (minutes / 60)) };
  });
}

/* Petits en-cas pour combler un manque, en portions réalistes. */
const SNACKS = [["skyr", 150], ["fromage_blanc0", 200], ["whey", 30], ["oeuf", 110], ["barre_proteinee", 60], ["banane", 120], ["amandes", 25],
  ["pain_complet", 70], ["beurre_cacahuete", 20], ["avoine", 50], ["cottage", 150], ["thon", 105], ["jambon", 80], ["pomme", 150], ["dattes", 40], ["lait_demi", 250]];
export function snackSuggestions(rem, targets, limit = 4) {
  if (!(rem.kcal > 80)) return [];
  const byId = Object.fromEntries(FOODS.map((f) => [f.id, f]));
  const need = { p: Math.max(0, rem.p) / (targets.protein || 1), c: Math.max(0, rem.c) / (targets.carbs || 1), f: Math.max(0, rem.f) / (targets.fat || 1) };
  return SNACKS.map(([id, g]) => {
    const food = byId[id]; if (!food) return null;
    const v = nutrientsFor(food, g);
    if (v.kcal > rem.kcal * 1.1) return null; // ne fait pas déborder la journée
    // Comble en priorité le macro qui manque le plus, pénalise ce qui dépasse déjà.
    const fill = (m, t, key) => (need[key] > 0 ? Math.min(v[m], Math.max(0, rem[m])) / (t || 1) * (1 + need[key]) : -v[m] / (t || 1));
    const score = fill("p", targets.protein, "p") * 1.3 + fill("c", targets.carbs, "c") + fill("f", targets.fat, "f");
    return { food, grams: g, ...v, score };
  }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, limit);
}

/* Série jour par jour pour le graphique de suivi (jours sans saisie : logged = false). */
export function dailySeries(log, days, today = dayKey()) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = shiftDay(today, -i);
    const list = entriesOf(log, day);
    out.push({ day, logged: list.length > 0, ...sumEntries(list) });
  }
  return out;
}

/* Contrôle mensuel des infos (poids, etc.) : à demander si jamais fait ou plus vieux que 30 jours. */
export const CHECK_EVERY_DAYS = 30;
export function needsProfileCheck(profile, now = Date.now()) {
  const t = Number(profile?.nutritionCheckAt) || 0;
  return now - t > CHECK_EVERY_DAYS * 864e5;
}
