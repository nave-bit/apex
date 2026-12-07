import { describe, expect, test } from "vitest";
import { TIERS, scoreToRank } from "../src/data/tiers.js";
import { EX_BY_KEY } from "../src/data/exercises.jsx";
import { perfToScore, setPerf } from "../src/lib/helpers.jsx";
import { levelFromLifetime, XP_PER_SET } from "../src/lib/xp.js";

describe("scoreToRank", () => {
  test("0 = premier rang niveau 1, presque 1 = dernier rang niveau 3", () => {
    expect(scoreToRank(0)).toMatchObject({ tier: TIERS[0], sub: 1, tierIdx: 0 });
    expect(scoreToRank(0.99999)).toMatchObject({ tier: TIERS[TIERS.length - 1], sub: 3 });
  });

  test("les valeurs hors bornes sont ramenées dans [0, 1[", () => {
    expect(scoreToRank(-5).tierIdx).toBe(0);
    expect(scoreToRank(42).tierIdx).toBe(TIERS.length - 1);
  });

  test("chaque rang a 3 sous-niveaux, dans l'ordre", () => {
    const per = 1 / TIERS.length;
    TIERS.forEach((t, i) => {
      expect(scoreToRank(i * per + 0.01 * per).sub).toBe(1);
      expect(scoreToRank(i * per + 0.5 * per).sub).toBe(2);
      expect(scoreToRank(i * per + 0.99 * per).sub).toBe(3);
      expect(scoreToRank(i * per + 0.5 * per).tier.key).toBe(t.key);
    });
  });
});

describe("perfToScore / setPerf", () => {
  const bench = () => EX_BY_KEY.bench;

  test("pas de score sans record ou sans poids de corps", () => {
    expect(perfToScore(bench(), 0, 80)).toBe(0);
    expect(perfToScore(bench(), 100, 0)).toBe(0);
  });

  test("le score augmente avec le record et reste entre 0 et 1", () => {
    let prev = -1;
    for (const kg of [40, 60, 80, 100, 140, 200, 300]) {
      const s = perfToScore(bench(), kg, 80);
      expect(s).toBeGreaterThanOrEqual(prev);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(1);
      prev = s;
    }
  });

  test("à record égal, un athlète plus léger a un meilleur score", () => {
    expect(perfToScore(bench(), 100, 60)).toBeGreaterThan(perfToScore(bench(), 100, 100));
  });

  test("setPerf : plus de répétitions au même poids = meilleure perf ; série vide = 0", () => {
    expect(setPerf(bench(), { weight: "80", reps: "10" }, 80)).toBeGreaterThan(setPerf(bench(), { weight: "80", reps: "5" }, 80));
    expect(setPerf(bench(), { weight: "80", reps: "" }, 80)).toBe(0);
    expect(setPerf(null, { weight: "80", reps: "5" }, 80)).toBe(0);
  });
});

describe("niveau d'XP cumulatif", () => {
  test("commence au niveau 1 et ne baisse jamais quand l'XP augmente", () => {
    expect(levelFromLifetime(0).level).toBe(1);
    expect(levelFromLifetime(-10).level).toBe(1);
    let prev = 0;
    for (let xp = 0; xp < 200000; xp += 777) {
      const { level, pct } = levelFromLifetime(xp);
      expect(level).toBeGreaterThanOrEqual(prev);
      expect(pct).toBeGreaterThanOrEqual(0);
      expect(pct).toBeLessThan(1);
      prev = level;
    }
  });

  test("XP_PER_SET est positif", () => {
    expect(XP_PER_SET).toBeGreaterThan(0);
  });
});
