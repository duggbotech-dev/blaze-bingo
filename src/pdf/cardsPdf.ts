// The print-shop file: A4 portrait, 4 cards per page (2×2), dashed cut lines.
import { jsPDF } from "jspdf";
import { LETTERS, cardId, catName, makeCard } from "../engine/cards";
import type { QA } from "../engine/questions";
import { FONT, registerFonts, type FontData } from "./font";

export interface CardsPdfOptions {
  gameId: string;
  venue: string;
  /** The game's 75 questions (its snapshot). */
  questions: QA[];
  from: number;
  count: number;
  fonts: FontData;
  /** Called after each page with the number of cards drawn so far. */
  onProgress?: (done: number, total: number) => void;
}

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 8;
const CARD_W = (PAGE_W - MARGIN * 2) / 2;
const CARD_H = (PAGE_H - MARGIN * 2) / 2;
const PAD = 5;
const HEAD_H = 7.6;
const FOOT_H = 5;
const LETTER_H = 6.5;
const ORANGE: [number, number, number] = [228, 87, 46]; // #e4572e
const GOLD: [number, number, number] = [255, 183, 3]; // #ffb703
const PT = 0.3528; // millimetres per point
const LINE = 1.12; // line height as a multiple of the font size

export const cardsFileName = (gameId: string, from: number, count: number): string =>
  `Blaze-Bingo_${gameId}_cards-${from}-to-${from + count - 1}.pdf`;

/** Prototype thresholds: more than 9 characters is smaller, more than 14 is smallest. */
const baseSize = (text: string): number => (text.length > 14 ? 7 : text.length > 9 ? 8.2 : 9.5);

/** Breaks an answer into pieces that may start a new line: at spaces and after hyphens. */
function pieces(text: string): { text: string; space: boolean }[] {
  const out: { text: string; space: boolean }[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    // no regex lookbehind here: older Safari webviews cannot parse it
    const parts = word.match(/[^-]+-*|-+/g) ?? [word];
    parts.forEach((p, i) => out.push({ text: p, space: i === 0 }));
  }
  return out;
}

/**
 * Picks the largest font size (from the prototype's size for this length, downwards)
 * at which the answer fits its square without splitting a word, and returns the lines.
 */
export function fitAnswer(doc: jsPDF, text: string, maxW: number, maxH: number): { size: number; lines: string[] } {
  const parts = pieces(text);
  for (let size = baseSize(text); size >= 4.4; size -= 0.3) {
    doc.setFontSize(size);
    if (parts.some((p) => doc.getTextWidth(p.text) > maxW)) continue;
    const lines: string[] = [];
    let cur = "";
    for (const p of parts) {
      const joined = cur === "" ? p.text : cur + (p.space ? " " : "") + p.text;
      if (cur !== "" && doc.getTextWidth(joined) > maxW) {
        lines.push(cur);
        cur = p.text;
      } else cur = joined;
    }
    if (cur) lines.push(cur);
    if (lines.length * size * PT * LINE <= maxH) return { size, lines };
  }
  // Extremely long single word: let jsPDF split it mid-word at the smallest size.
  doc.setFontSize(4.4);
  return { size: 4.4, lines: doc.splitTextToSize(text, maxW) as string[] };
}

function ellipsize(doc: jsPDF, text: string, maxW: number): string {
  if (doc.getTextWidth(text) <= maxW) return text;
  let t = text;
  while (t.length > 1 && doc.getTextWidth(t + "…") > maxW) t = t.slice(0, -1);
  return t.trimEnd() + "…";
}

function drawCard(doc: jsPDF, x0: number, y0: number, o: CardsPdfOptions, no: number): void {
  const grid = makeCard(o.gameId, no);
  const cat = catName(o.gameId);

  // dashed cut line
  doc.setDrawColor(136);
  doc.setLineWidth(0.2);
  doc.setLineDashPattern([1.6, 1.4], 0);
  doc.rect(x0, y0, CARD_W, CARD_H);
  doc.setLineDashPattern([], 0);

  const x = x0 + PAD;
  const y = y0 + PAD;
  const w = CARD_W - PAD * 2;

  // header: title, venue, orange rule
  doc.setFont(FONT, "bold");
  doc.setFontSize(13);
  doc.setTextColor(...ORANGE);
  doc.text("BLAZE BINGO", x, y + 4.4);
  doc.setFontSize(8);
  doc.setTextColor(17);
  doc.text(ellipsize(doc, o.venue.trim() || cat + " edition", w * 0.55), x + w, y + 4.4, { align: "right" });
  doc.setDrawColor(...ORANGE);
  doc.setLineWidth(0.8);
  doc.line(x, y + 6.1, x + w, y + 6.1);

  // grid
  const gy = y + HEAD_H;
  const gh = CARD_H - PAD * 2 - HEAD_H - FOOT_H;
  const cw = w / 5;
  const ch = (gh - LETTER_H) / 5;

  doc.setFillColor(...ORANGE);
  doc.rect(x, gy, w, LETTER_H, "F");
  doc.setFontSize(13);
  doc.setTextColor(255);
  LETTERS.forEach((l, c) => doc.text(l, x + cw * c + cw / 2, gy + LETTER_H / 2 + 1.65, { align: "center" }));

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const n = grid[r][c];
      const cx = x + cw * c;
      const cy = gy + LETTER_H + ch * r;
      if (n === 0) {
        doc.setFillColor(...GOLD);
        doc.rect(cx, cy, cw, ch, "F");
        doc.setFont(FONT, "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(17);
        doc.text("BLAZE", cx + cw / 2, cy + ch / 2 - 0.4, { align: "center" });
        doc.text("FREE", cx + cw / 2, cy + ch / 2 + 3.1, { align: "center" });
        continue;
      }
      // small number, top-left
      doc.setFont(FONT, "bold");
      doc.setFontSize(7);
      doc.setTextColor(85);
      doc.text(String(n), cx + 1, cy + 3);
      // answer, centred in the space under the number
      const answer = o.questions[n - 1]?.[1] ?? "";
      const top = cy + 3.4;
      const availH = ch - 3.4 - 0.8;
      const { size, lines } = fitAnswer(doc, answer, cw - 1.6, availH);
      const lh = size * PT * LINE;
      doc.setFontSize(size);
      doc.setTextColor(17);
      let ty = top + (availH - lines.length * lh) / 2 + lh * 0.76;
      for (const line of lines) {
        doc.text(line, cx + cw / 2, ty, { align: "center" });
        ty += lh;
      }
    }
  }

  // grid lines on top of the fills
  doc.setDrawColor(17);
  doc.setLineWidth(0.25);
  for (let c = 1; c < 5; c++) doc.line(x + cw * c, gy, x + cw * c, gy + gh);
  for (let r = 0; r < 5; r++) doc.line(x, gy + LETTER_H + ch * r, x + w, gy + LETTER_H + ch * r);
  doc.setLineWidth(0.6);
  doc.rect(x, gy, w, gh);

  // footer
  const fy = y0 + CARD_H - PAD - 0.9;
  doc.setFont(FONT, "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(17);
  doc.text(`${cat} · Game ${o.gameId}`, x, fy);
  doc.setFont(FONT, "bold");
  doc.setFontSize(9);
  doc.text("Card " + cardId(o.gameId, no), x + w, fy, { align: "right" });
}

const pause = () => new Promise<void>((r) => setTimeout(r, 0));

/** Builds the cards PDF page by page, yielding between pages so the window stays responsive. */
export async function buildCardsPdf(o: CardsPdfOptions): Promise<Uint8Array> {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  registerFonts(doc, o.fonts);
  doc.setProperties({ title: `Blaze Bingo ${o.gameId} cards ${o.from}-${o.from + o.count - 1}`, creator: "Blaze Bingo" });
  for (let i = 0; i < o.count; i += 4) {
    if (i > 0) doc.addPage();
    for (let j = i; j < Math.min(o.count, i + 4); j++) {
      const k = j - i;
      drawCard(doc, MARGIN + (k % 2) * CARD_W, MARGIN + Math.floor(k / 2) * CARD_H, o, o.from + j);
    }
    o.onProgress?.(Math.min(o.count, i + 4), o.count);
    await pause();
  }
  return new Uint8Array(doc.output("arraybuffer"));
}
