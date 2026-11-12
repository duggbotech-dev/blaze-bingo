import { describe, expect, it } from "vitest";
import { ID_RE, cardId, letterOf, makeCard, newId, parseCardRef, type CatCode } from "../src/engine/cards";
import { golden } from "./helpers";

describe("makeCard", () => {
  it("matches the prototype's cards", () => {
    expect(makeCard("NG-4821", 12)).toEqual(golden.card_NG4821_12);
    expect(makeCard("MX-1000", 1)).toEqual(golden.card_MX1000_1);
  });

  it("has 5 unique in-range numbers per column and a free centre", () => {
    for (const id of ["NG-4821", "AF-1000", "WD-9999", "MX-5555"]) {
      for (let no = 1; no <= 60; no++) {
        const g = makeCard(id, no);
        expect(g).toHaveLength(5);
        expect(g[2][2]).toBe(0);
        for (let c = 0; c < 5; c++) {
          const col = g.map((row) => row[c]).filter((n) => n !== 0);
          expect(col).toHaveLength(c === 2 ? 4 : 5);
          expect(new Set(col).size).toBe(col.length);
          for (const n of col) {
            expect(n).toBeGreaterThanOrEqual(c * 15 + 1);
            expect(n).toBeLessThanOrEqual(c * 15 + 15);
          }
        }
      }
    }
  });

  it("is deterministic and differs between cards", () => {
    expect(makeCard("NG-4821", 7)).toEqual(makeCard("NG-4821", 7));
    expect(makeCard("NG-4821", 7)).not.toEqual(makeCard("NG-4821", 8));
    expect(makeCard("NG-4821", 7)).not.toEqual(makeCard("NG-4822", 7));
  });
});

describe("ids", () => {
  it("formats card ids", () => {
    expect(cardId("NG-4821", 12)).toBe("NG-4821-012");
    expect(cardId("NG-4821", 1000)).toBe("NG-4821-1000");
  });
  it("generates valid game ids", () => {
    for (const cat of ["NG", "AF", "WD", "MX"] as CatCode[])
      for (let i = 0; i < 200; i++) expect(newId(cat)).toMatch(ID_RE);
    expect(newId("NG", () => 0)).toBe("NG-1000");
    expect(newId("NG", () => 0.99999)).toBe("NG-9999");
  });
  it("validates the game id format", () => {
    expect(ID_RE.test("NG-4821")).toBe(true);
    for (const bad of ["ng-4821", "NG-482", "NG-48211", "XX-1234", "NG4821", ""]) expect(ID_RE.test(bad)).toBe(false);
  });
  it("maps numbers to letters", () => {
    expect([1, 15, 16, 30, 31, 45, 46, 60, 61, 75].map(letterOf)).toEqual(["B", "B", "L", "L", "A", "A", "Z", "Z", "E", "E"]);
  });
});

describe("parseCardRef", () => {
  it("accepts a number or a full card id", () => {
    expect(parseCardRef("12", "NG-4821")).toEqual({ ok: true, no: 12 });
    expect(parseCardRef(" ng-4821-012 ", "NG-4821")).toEqual({ ok: true, no: 12 });
  });
  it("rejects cards from another game", () => {
    expect(parseCardRef("AF-1111-003", "NG-4821")).toEqual({ ok: false, reason: "wrong-game", otherGame: "AF-1111" });
  });
  it("rejects junk", () => {
    for (const bad of ["", "0", "abc", "-4", "NG-4821-000", "1.5"]) expect(parseCardRef(bad, "NG-4821").ok).toBe(false);
  });
});
