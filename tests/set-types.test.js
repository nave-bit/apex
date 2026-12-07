import { describe, expect, test } from "vitest";
import { cleanSetType, nextSetType, setLabel, withSetType, workSetCount, setTypeAria } from "../src/lib/setTypes.js";
import { EX_BY_KEY } from "../src/data/exercises.jsx";
import { bestPerfOf, setPerf, setValid } from "../src/lib/helpers.jsx";
import { progressionPlan } from "../src/lib/training.jsx";
import { sessionXp } from "../src/lib/xp.js";
import { parseHevy } from "../src/screens/DataTab.jsx";

const W = (weight, reps) => ({ weight: String(weight), reps: String(reps), type: "warmup" });
const N = (weight, reps) => ({ weight: String(weight), reps: String(reps) });
const D = (weight, reps) => ({ weight: String(weight), reps: String(reps), type: "drop" });

describe("types de série : outils", () => {
  test("cycle normale → échauffement → dégressive → normale", () => {
    expect(nextSetType(undefined)).toBe("warmup");
    expect(nextSetType("warmup")).toBe("drop");
    expect(nextSetType("drop")).toBeUndefined();
    expect(nextSetType("n'importe quoi")).toBe("warmup");
  });

  test("cleanSetType rejette les valeurs inconnues ou dangereuses", () => {
    expect(cleanSetType("warmup")).toBe("warmup");
    expect(cleanSetType("drop")).toBe("drop");
    for (const v of ["__proto__", "constructor", "toString", "WARMUP", 1, null, undefined]) expect(cleanSetType(v)).toBeUndefined();
  });

  test("withSetType ajoute ou retire le champ type sans toucher au reste", () => {
    expect(withSetType({ weight: "80", reps: "8", done: true }, "drop")).toEqual({ weight: "80", reps: "8", done: true, type: "drop" });
    expect(withSetType({ weight: "80", type: "drop" }, undefined)).toEqual({ weight: "80" });
    expect(withSetType({ weight: "80" }, "__proto__")).toEqual({ weight: "80" });
  });

  test("numérotation : É et D à part, les séries normales numérotées 1, 2, 3…", () => {
    const sets = [W(40, 10), W(60, 5), N(80, 8), N(80, 8), D(60, 12), N(80, 6)];
    expect(sets.map((_, i) => setLabel(sets, i))).toEqual(["É", "É", "1", "2", "D", "3"]);
  });

  test("workSetCount ne compte pas les échauffements", () => {
    expect(workSetCount([W(40, 10), N(80, 8), D(60, 12)])).toBe(2);
    expect(workSetCount(undefined)).toBe(0);
  });

  test("libellé accessible", () => {
    expect(setTypeAria(W(1, 1))).toMatch(/échauffement/);
    expect(setTypeAria(N(1, 1))).toMatch(/normale/);
  });
});

describe("l'échauffement ne compte pas dans les performances", () => {
  const bench = () => EX_BY_KEY.bench;

  test("setValid / setPerf", () => {
    expect(setValid(bench(), W(100, 5))).toBe(false);
    expect(setPerf(bench(), W(100, 5), 80)).toBe(0);
    expect(setValid(bench(), D(60, 12))).toBe(true);
    expect(setPerf(bench(), D(60, 12), 80)).toBeGreaterThan(0);
  });

  test("un échauffement plus lourd ne devient pas le record", () => {
    expect(bestPerfOf(bench(), [W(140, 3), N(80, 8)], 80)).toBe(setPerf(bench(), N(80, 8), 80));
  });

  test("pas d'XP pour les échauffements", () => {
    const only = { exercises: [{ key: "bench", sets: [W(60, 10), W(70, 5)] }] };
    const withWork = { exercises: [{ key: "bench", sets: [W(60, 10), N(80, 8)] }] };
    expect(sessionXp(only, 80, 1)).toBe(0);
    expect(sessionXp(withWork, 80, 1)).toBe(sessionXp({ exercises: [{ key: "bench", sets: [N(80, 8)] }] }, 80, 1));
  });
});

describe("pré-remplissage de la séance suivante", () => {
  test("reprend les échauffements en tête, progresse sur les séries de travail, garde la dégressive", () => {
    const last = [W(40, 10), W(60, 5), N(80, 8), N(80, 8), D(60, 12)];
    const plan = progressionPlan(EX_BY_KEY.bench, last, 8, 3);
    const brief = plan.sets.map((s) => `${s.type || "n"}:${s.weight}x${s.reps}`);
    expect(brief).toEqual(["warmup:40x10", "warmup:60x5", "n:82.5x8", "n:82.5x8", "drop:60x12"]);
    expect(plan.bumped).toBe(true);
    expect(plan.sets.every((s) => s.pre && !s.done)).toBe(true);
  });

  test("sans échauffement la dernière fois : rien n'est ajouté", () => {
    const plan = progressionPlan(EX_BY_KEY.bench, [N(80, 6), N(80, 6)], 8, 2);
    expect(plan.sets.map((s) => s.type)).toEqual([undefined, undefined]);
    expect(plan.sets.map((s) => s.weight)).toEqual(["80", "80"]);
  });

  test("uniquement des échauffements la dernière fois : pas de plan", () => {
    expect(progressionPlan(EX_BY_KEY.bench, [W(40, 10)], 8, 3)).toBeNull();
  });
});

describe("import Hevy", () => {
  test("warmup → échauffement, dropset → dégressive, normal/failure → normale", () => {
    const csv = [
      '"title","start_time","exercise_title","set_type","weight_kg","reps"',
      '"Push","1 janv. 2026, 10:00","Bench Press (Barbell)","warmup","40","10"',
      '"Push","1 janv. 2026, 10:00","Bench Press (Barbell)","normal","80","8"',
      '"Push","1 janv. 2026, 10:00","Bench Press (Barbell)","failure","80","6"',
      '"Push","1 janv. 2026, 10:00","Bench Press (Barbell)","dropset","60","12"',
    ].join("\n");
    const sets = parseHevy(csv).sessions[0].exercises[0].sets;
    expect(sets.map((s) => s.type)).toEqual(["warmup", undefined, undefined, "drop"]);
  });
});
