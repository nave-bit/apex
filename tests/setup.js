// Préparation commune des tests : stockage local en mémoire et catalogue d'exercices réel
// (public/exercices.json servi à la place de fetch("/exercices.json")).
import { readFileSync } from "node:fs";
import { beforeAll, vi } from "vitest";

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
  clear: () => mem.clear(),
  key: (i) => [...mem.keys()][i] ?? null,
  get length() { return mem.size; },
};
if (typeof globalThis.window === "undefined") globalThis.window = globalThis;

const catalogue = readFileSync(new URL("../public/exercices.json", import.meta.url), "utf8");
vi.stubGlobal("fetch", async (url) => {
  if (String(url).endsWith("/exercices.json")) return new Response(catalogue, { status: 200, headers: { "Content-Type": "application/json" } });
  throw new Error(`fetch interdit pendant les tests : ${url}`);
});

beforeAll(async () => {
  const { refreshExercises, EXERCISES } = await import("../src/data/exercises.jsx");
  await refreshExercises();
  if (!EXERCISES.length) throw new Error("Catalogue d'exercices non chargé");
});
