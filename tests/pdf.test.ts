import { describe, expect, it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { jsPDF } from "jspdf";
import { buildCardsPdf, cardsFileName, fitAnswer } from "../src/pdf/cardsPdf";
import { buildHostSheetPdf } from "../src/pdf/hostSheetPdf";
import { registerFonts } from "../src/pdf/font";
import { gameQuestions } from "../src/engine/questions";
import { factoryBanks } from "./helpers";

const font = (n: string) => readFileSync(resolve(__dirname, "../src/assets/fonts", n)).toString("base64");
const fonts = { regular: font("NotoSans-Regular.ttf"), bold: font("NotoSans-Bold.ttf") };
const banks = factoryBanks();
const out = process.env.PDF_OUT;
const isPdf = (b: Uint8Array) => Buffer.from(b.subarray(0, 5)).toString() === "%PDF-";

describe("cards PDF", () => {
  it("names the file as the spec says", () => {
    expect(cardsFileName("NG-4821", 101, 100)).toBe("Blaze-Bingo_NG-4821_cards-101-to-200.pdf");
  });

  it("puts 4 cards on each A4 page", async () => {
    const questions = gameQuestions("NG-4821", banks);
    const progress: number[] = [];
    const bytes = await buildCardsPdf({
      gameId: "NG-4821", venue: "Blaze", questions, from: 1, count: 10, fonts,
      onProgress: (d) => progress.push(d),
    });
    expect(isPdf(bytes)).toBe(true);
    expect(progress).toEqual([4, 8, 10]);
    const text = Buffer.from(bytes).toString("latin1");
    expect(text.match(/\/Type\s*\/Page\b/g)).toHaveLength(3);
    if (out) writeFileSync(resolve(out, "cards.pdf"), bytes);
  });

  it("fits every answer in every bank inside its square without splitting words", () => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    registerFonts(doc, fonts);
    doc.setFont("NotoSans", "bold");
    const cw = (97 - 10) / 5 - 1.6;
    const ch = 18;
    for (const k of ["NG", "AF", "WD"] as const) {
      for (const [, a] of banks[k]) {
        const { size, lines } = fitAnswer(doc, a, cw, ch);
        doc.setFontSize(size);
        expect(size).toBeGreaterThan(4.4);
        expect(lines.join("").replace(/\s/g, "")).toBe(a.replace(/\s/g, ""));
        for (const l of lines) expect(doc.getTextWidth(l)).toBeLessThanOrEqual(cw + 1e-6);
        expect(lines.length * size * 0.3528 * 1.12).toBeLessThanOrEqual(ch);
      }
    }
  });
});

describe("host sheet PDF", () => {
  it("builds for a mixed game", () => {
    const bytes = buildHostSheetPdf({ gameId: "MX-1000", venue: "Blaze, Lekki", questions: gameQuestions("MX-1000", banks), fonts });
    expect(isPdf(bytes)).toBe(true);
    if (out) writeFileSync(resolve(out, "host.pdf"), bytes);
  });
});
