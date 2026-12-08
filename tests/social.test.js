import { describe, expect, test } from "vitest";
import { cleanPseudo, cleanPublicStats, socialErr } from "../src/social/api.js";

describe("cleanPseudo", () => {
  test("enlève accents, espaces et caractères spéciaux, 20 caractères max", () => {
    expect(cleanPseudo("Élodie Martin")).toBe("Elodie_Martin");
    expect(cleanPseudo("<script>alert(1)</script>")).toBe("scriptalert1script");
    expect(cleanPseudo("a".repeat(40))).toHaveLength(20);
    expect(cleanPseudo(null)).toBe("");
  });
});

describe("cleanPublicStats (stats d'un autre compte, non fiables)", () => {
  test("null / undefined = stats privées, conservés tels quels", () => {
    expect(cleanPublicStats(null)).toBeNull();
    expect(cleanPublicStats(undefined)).toBeUndefined();
  });

  test("rejette ce qui n'est pas un objet", () => {
    expect(cleanPublicStats("hack")).toBeNull();
    expect(cleanPublicStats([1, 2])).toBeNull();
  });

  test("borne les nombres et ignore les clés inconnues ou dangereuses", () => {
    const st = JSON.parse(JSON.stringify({
      level: 1e9, overall: -3, n: "12",
      ex: { bench: { s: 5000, b: 99999 }, exercice_inexistant: { s: 1 } },
      days: { "2026-01-01": [1e12, 3, 50], "pas-une-date": [1, 1, 1] },
      mus: { pecs: 500, inconnu: 1 },
    }));
    const out = cleanPublicStats(JSON.parse(JSON.stringify(st).replace('"mus":{', '"mus":{"__proto__":{"x":1},')));
    expect(out.level).toBe(1000);
    expect(out.overall).toBe(0);
    expect(out.n).toBe(12);
    expect(out.ex).toEqual({ bench: { s: 100, b: 2000 } });
    expect(out.days).toEqual({ "2026-01-01": [1e8, 3, 50] });
    expect(out.mus).toEqual({ pecs: 100 });
    expect({}.x).toBeUndefined();
  });
});

describe("socialErr", () => {
  test("message clair pour un pseudo déjà pris", () => {
    expect(socialErr({ code: "23505", message: "duplicate key" })).toMatch(/déjà pris/);
  });
});

describe("photos de profil des amis", () => {
  test("safeAvatar n'accepte qu'une petite image base64", async () => {
    const { safeAvatar } = await import("../src/lib/security.js");
    expect(safeAvatar("data:image/jpeg;base64,Qk9C")).toBe("data:image/jpeg;base64,Qk9C");
    expect(safeAvatar("data:image/svg+xml;base64,PHN2Zz4=")).toBeNull();
    expect(safeAvatar("https://exemple.fr/photo.jpg")).toBeNull();
    expect(safeAvatar("data:image/jpeg;base64," + "A".repeat(40000))).toBeNull();
    expect(safeAvatar(null)).toBeNull();
  });

  test("loadFriendAvatars : garde seulement les photos valides, tolère les erreurs", async () => {
    const { loadFriendAvatars } = await import("../src/social/api.js");
    const ok = await loadFriendAvatars({ avatars: async () => [
      { user_id: "u1", avatar: "data:image/jpeg;base64,Qk9C" },
      { user_id: "u2", avatar: "javascript:alert(1)" },
      { user_id: "__proto__", avatar: "data:image/png;base64,iVBORw0KGgo=" },
      null,
    ] });
    expect(ok.u1).toBe("data:image/jpeg;base64,Qk9C");
    expect(ok.u2).toBeUndefined();
    expect({}.avatar).toBeUndefined();
    expect(await loadFriendAvatars({ avatars: async () => { throw new Error("function friend_avatars does not exist"); } })).toEqual({});
    expect(await loadFriendAvatars({})).toEqual({});
    expect(await loadFriendAvatars(null)).toEqual({});
  });
});
