import { afterEach, describe, expect, test } from "vitest";
import { EXERCISES, EX_BY_KEY, customMuscles, customToExercise, installCustomExercises } from "../src/data/exercises.jsx";
import { perfToScore, setPerf } from "../src/lib/helpers.jsx";
import { computeRankState } from "../src/ranks/RankBadge.jsx";
import { muscleEligibility } from "../src/ranks/engine.js";
import { buildPublicStats, cleanPublicStats } from "../src/social/api.js";
import { applySuggestionStatuses } from "../src/lib/exSuggest.js";
import { findSimilarExercise, newCustomKey } from "../src/screens/CustomExercise.jsx";
import { mergeBundles } from "../src/lib/sync.js";

const rec = (over = {}) => ({ id: "perso_abc1234567", key: "perso_abc1234567", name: "Hip thrust machine", muscle: "fessiers", secondary: ["ischios"], loadType: "machine", ...over });
afterEach(() => installCustomExercises([]));

describe("exercices perso", () => {
  test("fiche -> exercice : répartition, type de charge, jamais de niveau Challenger", () => {
    const ex = customToExercise(rec({ notes: "Dos plat\nPause en haut" }));
    expect(ex).toMatchObject({ key: "perso_abc1234567", primary: "fessiers", loadType: "machine", custom: true, bw: false });
    expect(ex.muscles).toEqual({ fessiers: 0.7, ischios: 0.3 });
    expect(ex.tips).toEqual(["Dos plat", "Pause en haut"]);
    expect(ex.eliteRatio).toBeUndefined();
    expect(customToExercise(rec({ loadType: "pdc" })).bw).toBe(true);
    expect(customMuscles("pecs", ["triceps", "epaules"])).toEqual({ pecs: 0.7, triceps: 0.15, epaules: 0.15 });
  });

  test("fiches invalides refusées (clé, muscle, nom)", () => {
    expect(customToExercise(rec({ key: "bench" }))).toBeNull();
    expect(customToExercise(rec({ muscle: "cou" }))).toBeNull();
    expect(customToExercise(rec({ name: "" }))).toBeNull();
    expect(newCustomKey()).toMatch(/^perso_[a-z0-9]{10}$/);
  });

  test("installés en tête du catalogue ; archivés gardés pour l'historique seulement ; officiel prioritaire", () => {
    const n = EXERCISES.filter((e) => !e.custom).length;
    installCustomExercises([rec(), rec({ key: "perso_old0000000", id: "perso_old0000000", archived: true }), rec({ key: "perso_bad", id: "perso_bad" })]);
    expect(EXERCISES[0].key).toBe("perso_abc1234567");
    expect(EXERCISES.filter((e) => e.custom).length).toBe(1);
    expect(EX_BY_KEY.perso_old0000000?.archived).toBe(true);
    expect(EXERCISES.filter((e) => !e.custom).length).toBe(n);
    installCustomExercises([]);
    expect(EX_BY_KEY.perso_abc1234567).toBeUndefined();
    expect(EXERCISES.some((e) => e.custom)).toBe(false);
    // une fiche perso dont la clé existe dans la base officielle (validée) est ignorée
    const official = EX_BY_KEY.bench;
    installCustomExercises([rec({ key: "perso_zzzzzzzzzz", id: "perso_zzzzzzzzzz" })]);
    EX_BY_KEY.perso_zzzzzzzzzz = { ...official, key: "perso_zzzzzzzzzz", custom: false };
    installCustomExercises([rec({ key: "perso_zzzzzzzzzz", id: "perso_zzzzzzzzzz", name: "Autre" })], true);
    expect(EX_BY_KEY.perso_zzzzzzzzzz.custom).toBe(false);
    delete EX_BY_KEY.perso_zzzzzzzzzz;
  });

  test("jamais classé : score 0, ignoré par les rangs muscle et global", () => {
    installCustomExercises([rec({ muscle: "pecs", secondary: [], loadType: "libre" })]);
    const ex = EX_BY_KEY.perso_abc1234567;
    expect(perfToScore(ex, 500, 80)).toBe(0);
    expect(setPerf(ex, { weight: 100, reps: 5 }, 80)).toBeGreaterThan(0); // records quand même suivis
    const lifts = { perso_abc1234567: { best1RM: 500 } };
    const history = [1, 2, 3, 4].map((d) => ({ date: `2026-12-0${d}T10:00:00Z`, exercises: [{ key: "perso_abc1234567", sets: [{ weight: 100, reps: 5 }] }] }));
    const st = computeRankState(lifts, history, 80, { exercises: EX_BY_KEY });
    expect(st.levels.some((l) => l.exKey === "perso_abc1234567")).toBe(false);
    expect(st.muscleScores.pecs).toBe(0);
    const elig = muscleEligibility("pecs", { perso_abc1234567: 10 }, { exercises: EX_BY_KEY });
    expect(elig.perExercise.length).toBe(0);
  });

  test("jamais publié dans les stats sociales", () => {
    installCustomExercises([rec()]);
    const history = [{ date: new Date().toISOString(), exercises: [{ key: "perso_abc1234567", sets: [{ weight: 300, reps: 10 }] }] }];
    const pub = buildPublicStats({ history, lifts: { perso_abc1234567: { best1RM: 400 } }, bw: 80, levelInfo: { level: 1 }, overall: 0, muscleScores: {}, exStats: {} });
    expect(pub.ex.perso_abc1234567).toBeUndefined();
    expect(Object.keys(pub.exd)).toEqual([]);
    expect(Object.values(pub.days)[0]).toEqual([0, 1, 0]);
    expect(cleanPublicStats({ ex: { perso_abc1234567: { s: 1, b: 999 } } }).ex).toEqual({});
  });

  test("doublon d'un exo officiel détecté (accents et casse ignorés)", () => {
    const bench = EX_BY_KEY.bench;
    expect(findSimilarExercise(bench.name.toUpperCase())?.key).toBe("bench");
    expect(findSimilarExercise("Mon exo inventé xyz")).toBeNull();
  });

  test("statuts de validation appliqués aux fiches ; synchro entre appareils", () => {
    const list = [rec({ suggestion: { status: "pending", at: 1 } })];
    const out = applySuggestionStatuses(list, { perso_abc1234567: { status: "rejected", note: "Existe déjà" } });
    expect(out[0].suggestion).toMatchObject({ status: "rejected", note: "Existe déjà" });
    expect(applySuggestionStatuses(out, { perso_abc1234567: { status: "rejected", note: "Existe déjà" } })).toBe(out);
    const merged = mergeBundles({ apex_customex: [rec()] }, { apex_customex: [rec({ key: "perso_cloud00000", id: "perso_cloud00000" })] }, false).apex_customex;
    expect(merged.map((c) => c.key).sort()).toEqual(["perso_abc1234567", "perso_cloud00000"]);
  });
});
