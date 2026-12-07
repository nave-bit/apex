import { describe, expect, test } from "vitest";
import { sanitizeJson, safeYtId, safeDataImg, csvCell, isPlainObj } from "../src/lib/security.js";

describe("sanitizeJson (fichiers importés non fiables)", () => {
  test("supprime __proto__, prototype et constructor", () => {
    const evil = JSON.parse('{"a":1,"__proto__":{"pwned":true},"constructor":{"x":1},"nested":{"prototype":2,"ok":3}}');
    const out = sanitizeJson(evil);
    expect(out).toEqual({ a: 1, nested: { ok: 3 } });
    expect({}.pwned).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(out, "__proto__")).toBe(false);
  });

  test("remplace les nombres non finis par null", () => {
    expect(sanitizeJson({ a: NaN, b: Infinity, c: 4 })).toEqual({ a: null, b: null, c: 4 });
  });

  test("limite la profondeur", () => {
    let deep = { v: 1 };
    for (let i = 0; i < 30; i++) deep = { d: deep };
    const out = sanitizeJson(deep);
    let depth = 0, cur = out;
    while (cur && cur.d) { cur = cur.d; depth++; }
    expect(depth).toBeLessThanOrEqual(13);
  });

  test("tronque les listes trop longues", () => {
    expect(sanitizeJson(new Array(25000).fill(1))).toHaveLength(20000);
  });

  test("rejette fonctions et undefined", () => {
    expect(sanitizeJson(() => 1)).toBeNull();
    expect(sanitizeJson(undefined)).toBeNull();
  });
});

describe("validations", () => {
  test("safeYtId n'accepte que des ID YouTube de 11 caractères", () => {
    expect(safeYtId("dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(safeYtId("dQw4w9WgXc")).toBeNull();
    expect(safeYtId('abc"><scrip')).toBeNull();
    expect(safeYtId(null)).toBeNull();
  });

  test("safeDataImg n'accepte que des images data:image en base64", () => {
    expect(safeDataImg("data:image/png;base64,iVBORw0KGgo=")).toBe("data:image/png;base64,iVBORw0KGgo=");
    expect(safeDataImg("https://evil.example/pixel.png")).toBeNull();
    expect(safeDataImg("data:image/svg+xml;base64,PHN2Zz4=")).toBeNull();
    expect(safeDataImg("data:image/png;base64,abc);background:url(x)")).toBeNull();
  });

  test("isPlainObj", () => {
    expect(isPlainObj({})).toBe(true);
    expect(isPlainObj([])).toBe(false);
    expect(isPlainObj(null)).toBe(false);
  });
});

describe("csvCell (export CSV ouvert dans Excel)", () => {
  test("neutralise les formules", () => {
    for (const f of ["=1+1", "+cmd", "-2", "@SUM(A1)"]) expect(csvCell(f)).toBe(`"'${f}"`);
  });
  test("double les guillemets et entoure la valeur", () => {
    expect(csvCell('Dév "couché"')).toBe('"Dév ""couché"""');
    expect(csvCell(null)).toBe('""');
    expect(csvCell(42)).toBe('"42"');
  });
});
