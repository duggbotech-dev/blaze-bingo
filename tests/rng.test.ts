import { describe, expect, it } from "vitest";
import { hash, rngFrom, shuffle, range } from "../src/engine/rng";
import { golden } from "./helpers";

describe("hash (FNV-1a 32-bit)", () => {
  it("matches the prototype for fixed inputs", () => {
    expect(hash("")).toBe(2166136261);
    expect(hash("a")).toBe(3826002220);
    expect(hash("NG-4821")).toBe(4130584496);
    expect(hash("MX-1000#12")).toBe(3492792632);
    expect(hash("Blaze ₦")).toBe(2387018325);
    for (const [k, v] of Object.entries(golden.hash)) expect(hash(k)).toBe(v);
  });
});

describe("rngFrom (mulberry32)", () => {
  it("produces the prototype's sequence", () => {
    const r = rngFrom(12345);
    expect([r(), r(), r(), r(), r()]).toEqual([
      0.9797282677609473, 0.3067522644996643, 0.484205421525985, 0.817934412509203, 0.5094283693470061,
    ]);
    const r2 = rngFrom(hash("NG-4821"));
    expect([r2(), r2(), r2()]).toEqual(golden.rngNG);
  });
  it("stays within [0, 1)", () => {
    const r = rngFrom(7);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe("shuffle", () => {
  it("matches the prototype's Fisher–Yates order", () => {
    expect(shuffle(range(1, 10), rngFrom(42))).toEqual([1, 8, 4, 6, 3, 2, 9, 10, 5, 7]);
  });
  it("keeps every element", () => {
    expect(shuffle(range(1, 75), Math.random).sort((a, b) => a - b)).toEqual(range(1, 75));
  });
});
