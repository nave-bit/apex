import { describe, expect, it } from "vitest";
import { FOODS, dayKey, entriesOf, nutrientsFor, pruneLog, recentFoods, remaining, searchFoods, shiftDay, sumEntries } from "../src/data/foods.js";
import { computeMacros } from "../src/data/nutrition.js";
import { mergeBundles } from "../src/lib/sync.js";

const riz = FOODS.find((f) => f.id === "riz_cuit");
const poulet = FOODS.find((f) => f.id === "poulet");

describe("journal alimentaire", () => {
  it("base d'aliments cohérente (ids uniques, kcal ≈ 4P + 4G + 9L)", () => {
    const ids = new Set(FOODS.map((f) => f.id));
    expect(ids.size).toBe(FOODS.length);
    for (const f of FOODS) {
      if (["biere", "vin"].includes(f.id)) continue; // l'alcool apporte 7 kcal/g en plus
      const calc = f.p * 4 + f.c * 4 + f.f * 9;
      expect(Math.abs(calc - f.k), f.n).toBeLessThanOrEqual(Math.max(25, f.k * 0.15));
    }
  });

  it("calcule les valeurs pour une quantité", () => {
    expect(nutrientsFor(riz, 200)).toEqual({ kcal: 260, p: 5.4, c: 56, f: 0.6 });
    expect(nutrientsFor(riz, 0).kcal).toBe(0);
  });

  it("recherche sans accents et par plusieurs mots", () => {
    expect(searchFoods("oeuf").some((f) => f.id === "oeuf")).toBe(true);
    expect(searchFoods("epinard")[0].id).toBe("epinards");
    expect(searchFoods("poulet cru")[0].id).toBe("poulet_cru");
    expect(searchFoods("")).toEqual([]);
  });

  it("totaux du jour et ce qu'il reste", () => {
    const day = "2026-12-15";
    const log = [
      { id: "a", day, meal: "dejeuner", ...nutrientsFor(riz, 200), food: riz, grams: 200, at: 1 },
      { id: "b", day, meal: "dejeuner", ...nutrientsFor(poulet, 150), food: poulet, grams: 150, at: 2 },
      { id: "c", day, deleted: true, at: 3 },
      { id: "d", day: "2026-12-14", meal: "diner", kcal: 500, p: 1, c: 1, f: 1, food: riz, grams: 10, at: 0 },
    ];
    const t = sumEntries(entriesOf(log, day));
    expect(t).toEqual({ kcal: 485, p: 51.9, c: 56, f: 4.4 });
    const target = computeMacros(80, "maintien");
    const left = remaining(target, t);
    expect(left.kcal).toBe(target.kcal - 485);
    expect(left.p).toBeCloseTo(target.protein - 51.9, 1);
    expect(remaining({ kcal: 100, protein: 10, carbs: 10, fat: 1 }, t).kcal).toBeLessThan(0);
    expect(recentFoods(log).map((r) => r.food.id)).toEqual(["poulet", "riz_cuit"]);
  });

  it("dates locales et nettoyage du journal", () => {
    expect(dayKey(new Date(2026, 0, 5, 0, 30))).toBe("2026-01-05");
    expect(shiftDay("2026-03-01", -1)).toBe("2026-02-28");
    expect(pruneLog([{ id: "x", day: "2020-01-01" }, { id: "y", day: "2026-12-01" }], "2026-12-15").map((e) => e.id)).toEqual(["y"]);
  });

  it("synchro : les deux appareils sont réunis et une suppression n'est pas annulée", () => {
    const local = { apex_food: [{ id: "a", day: "2026-12-15", deleted: true, at: 5 }, { id: "b", day: "2026-12-15", kcal: 100 }] };
    const cloud = { apex_food: [{ id: "a", day: "2026-12-15", kcal: 300, at: 1 }, { id: "c", day: "2026-12-15", kcal: 50 }] };
    const out = mergeBundles(local, cloud, false).apex_food;
    expect(out.map((e) => e.id).sort()).toEqual(["a", "b", "c"]);
    expect(out.find((e) => e.id === "a").deleted).toBe(true);
    expect(entriesOf(out, "2026-12-15").length).toBe(2);
  });
});

import { burnSuggestions, cardioKcalOn, dailySeries, needsProfileCheck, snackSuggestions } from "../src/data/foods.js";
import { bmrOf, zoneOf } from "../src/data/nutrition.js";

describe("nutrition v2", () => {
  it("cibles précises avec âge/taille/sexe, sinon estimation au poids", () => {
    const p = { age: 25, height: 180, sexe: "homme", activity: "modere" };
    expect(Math.round(bmrOf(80, p))).toBe(1805);
    expect(computeMacros(80, "maintien", p)).toMatchObject({ kcal: 2800, precise: true });
    expect(computeMacros(80, "seche", p).kcal).toBe(2380);
    expect(computeMacros(80, "maintien", { sexe: "autre" })).toMatchObject({ kcal: 2640, precise: false });
  });

  it("zone ±10 %", () => {
    expect(zoneOf(1790, 2000)).toBe("bas");
    expect(zoneOf(2150, 2000)).toBe("zone");
    expect(zoneOf(2250, 2000)).toBe("haut");
  });

  it("activités pour brûler un excès (arrondi aux 5 min, au moins l'excès)", () => {
    const list = burnSuggestions(300, 80);
    const run = list.find((a) => a.key === "course");
    expect(run.minutes).toBe(25);
    for (const a of list) expect(a.kcal).toBeGreaterThanOrEqual(300 * 0.95);
    expect(burnSuggestions(0, 80)).toEqual([]);
  });

  it("en-cas : ne dépassent pas ce qui reste et privilégient les protéines manquantes", () => {
    const targets = { kcal: 2600, protein: 160, carbs: 300, fat: 80 };
    const s = snackSuggestions({ kcal: 300, p: 60, c: 10, f: 5 }, targets);
    expect(s.length).toBeGreaterThan(0);
    for (const x of s) expect(x.kcal).toBeLessThanOrEqual(330);
    expect(s[0].p).toBeGreaterThanOrEqual(15);
    expect(snackSuggestions({ kcal: 50, p: 0, c: 0, f: 0 }, targets)).toEqual([]);
  });

  it("série quotidienne, cardio du jour et contrôle mensuel", () => {
    const log = [{ id: "a", day: "2026-12-14", kcal: 2000, p: 100, c: 200, f: 60 }, { id: "b", day: "2026-12-15", deleted: true }];
    const s = dailySeries(log, 3, "2026-12-15");
    expect(s.map((d) => [d.day, d.logged, d.kcal])).toEqual([["2026-12-13", false, 0], ["2026-12-14", true, 2000], ["2026-12-15", false, 0]]);
    const noon = new Date(2026, 11, 15, 12).toISOString();
    expect(cardioKcalOn([{ date: noon, kcal: 250 }, { date: new Date(2026, 11, 14, 12).toISOString(), kcal: 100 }], "2026-12-15")).toBe(250);
    const now = Date.UTC(2026, 11, 15);
    expect(needsProfileCheck({}, now)).toBe(true);
    expect(needsProfileCheck({ nutritionCheckAt: now - 10 * 864e5 }, now)).toBe(false);
    expect(needsProfileCheck({ nutritionCheckAt: now - 31 * 864e5 }, now)).toBe(true);
  });
});
