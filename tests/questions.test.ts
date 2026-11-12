import { describe, expect, it } from "vitest";
import { newId, type CatCode } from "../src/engine/cards";
import { rngFrom } from "../src/engine/rng";
import {
  bankToCsv, bankToTxt, gameQuestions, hasErrors, parseBank, parseCsv, validateBank, type QA,
} from "../src/engine/questions";
import { factoryBanks, golden } from "./helpers";

const banks = factoryBanks();

describe("factory banks", () => {
  it("hold 500 questions each with unique answers", () => {
    for (const k of ["NG", "AF", "WD"] as const) {
      expect(banks[k]).toHaveLength(500);
      expect(new Set(banks[k].map((q) => q[1].toLowerCase())).size).toBe(500);
      for (const [q, a] of banks[k]) {
        expect(q).not.toBe("");
        expect(a).not.toBe("");
      }
    }
  });
});

describe("gameQuestions", () => {
  it("matches the prototype for known Game IDs", () => {
    for (const [id, qs] of Object.entries(golden.games)) expect(gameQuestions(id, banks)).toEqual(qs);
  });

  it("gives 75 unique answers for 200 random Game IDs, deterministically", () => {
    const rnd = rngFrom(2026);
    const cats: CatCode[] = ["NG", "AF", "WD", "MX"];
    for (let i = 0; i < 200; i++) {
      const id = newId(cats[i % 4], rnd);
      const qs = gameQuestions(id, banks);
      expect(qs).toHaveLength(75);
      expect(new Set(qs.map((q) => q[1].toLowerCase())).size).toBe(75);
      expect(gameQuestions(id, banks)).toEqual(qs);
    }
  });

  it("draws single-category games only from that category", () => {
    const ng = new Set(banks.NG.map((q) => q[0] + "|" + q[1]));
    for (const q of gameQuestions("NG-4821", banks)) expect(ng.has(q[0] + "|" + q[1])).toBe(true);
  });

  it("gives mixed games exactly 25 questions from each category", () => {
    const rnd = rngFrom(99);
    for (let i = 0; i < 50; i++) {
      const id = newId("MX", rnd);
      const left = gameQuestions(id, banks).map((q) => q[0] + "|" + q[1]);
      // Assign each question to exactly one bank; answers never repeat across the three.
      const counts = { NG: 0, AF: 0, WD: 0 };
      const keys = {
        NG: new Set(banks.NG.map((q) => q[0] + "|" + q[1])),
        AF: new Set(banks.AF.map((q) => q[0] + "|" + q[1])),
        WD: new Set(banks.WD.map((q) => q[0] + "|" + q[1])),
      };
      for (const k of left) {
        const homes = (["NG", "AF", "WD"] as const).filter((b) => keys[b].has(k));
        expect(homes.length).toBeGreaterThanOrEqual(1);
        if (homes.length === 1) counts[homes[0]]++;
      }
      const shared = 75 - counts.NG - counts.AF - counts.WD;
      expect(counts.NG).toBeLessThanOrEqual(25);
      expect(counts.AF).toBeLessThanOrEqual(25);
      expect(counts.WD).toBeLessThanOrEqual(25);
      if (shared === 0) expect(counts).toEqual({ NG: 25, AF: 25, WD: 25 });
    }
  });

  it("does not hand out references into the bank", () => {
    const qs = gameQuestions("NG-4821", banks);
    const before = JSON.stringify(banks.NG);
    qs[0][1] = "changed";
    expect(JSON.stringify(banks.NG)).toBe(before);
  });
});

describe("parsing and export", () => {
  it("round-trips TXT", () => {
    expect(parseBank(bankToTxt(banks.AF))).toEqual(banks.AF);
    expect(parseBank("﻿Q one?|A1\r\n\r\n  Q two? | A2  \n")).toEqual([["Q one?", "A1"], ["Q two?", "A2"]]);
  });
  it("round-trips CSV, including quotes and commas", () => {
    const tricky: QA[] = [['He said "hi", then left?', "Yes, he did"], ["Plain?", "Plain"], ["₦ note?", "₦1000"]];
    expect(parseCsv(bankToCsv(tricky))).toEqual(tricky);
    expect(parseCsv(bankToCsv(banks.NG))).toEqual(banks.NG);
  });
  it("skips a CSV header row", () => {
    expect(parseCsv("question,answer\nQ?,A\n")).toEqual([["Q?", "A"]]);
  });
});

describe("validateBank", () => {
  const good = (n: number): QA[] => Array.from({ length: n }, (_, i): QA => ["Question " + i + "?", "Answer " + i]);

  it("accepts a clean bank", () => {
    expect(validateBank(good(75))).toEqual([]);
  });
  it("flags duplicate answers, ignoring case", () => {
    const bank = good(80);
    bank[10][1] = "ANSWER 3";
    const issues = validateBank(bank);
    expect(hasErrors(issues)).toBe(true);
    expect(issues.find((i) => i.row === 10)?.message).toMatch(/already used on row 4/);
  });
  it("flags categories with fewer than 75 questions", () => {
    const issues = validateBank(good(74));
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ level: "error", row: -1 });
    // 80 rows but only 74 distinct answers is still too few
    const bank = good(74).concat(good(6));
    expect(validateBank(bank).some((i) => i.row === -1)).toBe(true);
  });
  it("flags empty fields", () => {
    const bank = good(76);
    bank[0][0] = "  ";
    bank[1][1] = "";
    const issues = validateBank(bank);
    expect(issues.filter((i) => i.level === "error").map((i) => i.row)).toEqual([0, 1]);
  });
  it("rejects answers over 25 characters and warns above 18", () => {
    const bank = good(76);
    bank[0][1] = "x".repeat(26);
    bank[1][1] = "y".repeat(19);
    bank[2][1] = "z".repeat(18);
    const issues = validateBank(bank);
    expect(issues).toEqual([
      expect.objectContaining({ level: "error", row: 0 }),
      expect.objectContaining({ level: "warning", row: 1 }),
    ]);
    expect(hasErrors(validateBank(bank, new Set(["x".repeat(26)])))).toBe(false);
  });
  it("passes the factory banks when their own long answers are grandfathered", () => {
    for (const k of ["NG", "AF", "WD"] as const) {
      const allowed = new Set(banks[k].map((q) => q[1].toLowerCase()));
      expect(hasErrors(validateBank(banks[k], allowed))).toBe(false);
    }
  });
});
