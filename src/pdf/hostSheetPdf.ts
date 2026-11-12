// Host answer sheet: all 75 numbers with question, answer and a tick column.
import { jsPDF } from "jspdf";
import { catName, letterOf } from "../engine/cards";
import type { QA } from "../engine/questions";
import { FONT, registerFonts, type FontData } from "./font";

export interface HostSheetOptions {
  gameId: string;
  venue: string;
  questions: QA[];
  fonts: FontData;
}

const M = 10;
const W = 210 - M * 2;
const BOTTOM = 297 - 12;
const COL = { no: 14, answer: 44, tick: 9 };
const Q_W = W - COL.no - COL.answer - COL.tick;
const SIZE = 8.5;
const LH = SIZE * 0.3528 * 1.2;
const PADY = 1.3;
const PADX = 1.6;

export const hostSheetFileName = (gameId: string): string => `Blaze-Bingo_${gameId}_host-answer-sheet.pdf`;

export function buildHostSheetPdf(o: HostSheetOptions): Uint8Array {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  registerFonts(doc, o.fonts);
  doc.setProperties({ title: `Blaze Bingo ${o.gameId} host answer sheet`, creator: "Blaze Bingo" });
  const xs = [M, M + COL.no, M + COL.no + Q_W, M + COL.no + Q_W + COL.answer, M + W];

  const rowBox = (y: number, h: number, fill: boolean) => {
    if (fill) {
      doc.setFillColor(255, 232, 220);
      doc.rect(M, y, W, h, "F");
    }
    doc.setDrawColor(153);
    doc.setLineWidth(0.2);
    doc.rect(M, y, W, h);
    for (const x of xs.slice(1, 4)) doc.line(x, y, x, y + h);
  };

  const header = (y: number): number => {
    const h = LH + PADY * 2;
    rowBox(y, h, true);
    doc.setFont(FONT, "bold");
    doc.setFontSize(SIZE);
    doc.setTextColor(17);
    ["No.", "Question", "Answer"].forEach((t, i) => doc.text(t, xs[i] + PADX, y + PADY + LH * 0.78));
    // a drawn tick, so it does not depend on the font having a check-mark glyph
    const tx = xs[3] + COL.tick / 2;
    const ty = y + h / 2;
    doc.setDrawColor(17);
    doc.setLineWidth(0.4);
    doc.lines([[1, 1.1], [2, -2.6]], tx - 1.5, ty + 0.3, [1, 1], "S");
    return y + h;
  };

  doc.setFont(FONT, "bold");
  doc.setFontSize(15);
  doc.setTextColor(17);
  doc.text("Blaze Bingo · Host answer sheet", M, M + 5);
  doc.setFont(FONT, "normal");
  doc.setFontSize(9);
  const venue = o.venue.trim();
  const intro = `Game ${o.gameId} · ${catName(o.gameId)}${venue ? " · " + venue : ""}. Keep this sheet away from players. Tick each number as you call it if the laptop is unavailable.`;
  const introLines = doc.splitTextToSize(intro, W) as string[];
  doc.text(introLines, M, M + 10.5);
  let y = header(M + 10.5 + introLines.length * 4 + 0.5);

  o.questions.forEach(([q, a], i) => {
    doc.setFontSize(SIZE);
    doc.setFont(FONT, "normal");
    const qLines = doc.splitTextToSize(q, Q_W - PADX * 2) as string[];
    doc.setFont(FONT, "bold");
    const aLines = doc.splitTextToSize(a, COL.answer - PADX * 2) as string[];
    const h = Math.max(qLines.length, aLines.length) * LH + PADY * 2;
    if (y + h > BOTTOM) {
      doc.addPage();
      y = header(M);
    }
    rowBox(y, h, false);
    const base = y + PADY + LH * 0.78;
    doc.setFont(FONT, "bold");
    doc.setFontSize(SIZE);
    doc.setTextColor(17);
    doc.text(`${letterOf(i + 1)} ${i + 1}`, xs[0] + PADX, base);
    doc.text(aLines, xs[2] + PADX, base, { lineHeightFactor: 1.2 });
    doc.setFont(FONT, "normal");
    doc.text(qLines, xs[1] + PADX, base, { lineHeightFactor: 1.2 });
    y += h;
  });

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setFont(FONT, "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(102);
    doc.text(`Game ${o.gameId} · host answer sheet · page ${p} of ${pages}`, M + W, 297 - 6, { align: "right" });
  }
  return new Uint8Array(doc.output("arraybuffer"));
}
