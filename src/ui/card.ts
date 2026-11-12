import { CATS, LETTERS, cardId, catOf, makeCard } from "../engine/cards";
import type { QA } from "../engine/questions";
import type { Cell } from "../engine/win";
import { esc } from "./dom";

/** Prototype thresholds: more than 9 characters is smaller, more than 14 is smallest. */
const sizeClass = (t: string): string => (t.length > 14 ? "s2" : t.length > 9 ? "s1" : "");

export interface CardView {
  gameId: string;
  venue: string;
  questions: QA[];
  marks?: boolean[][];
  win?: Cell[];
}

/** On-screen card, used by the preview and the winner check. */
export function cardHTML(no: number, v: CardView): string {
  const grid = makeCard(v.gameId, no);
  const cat = CATS[catOf(v.gameId)];
  const win = new Set((v.win || []).map(([r, c]) => r + "," + c));
  let h = `<div class="pcard"><div class="ph"><b>BLAZE BINGO</b><span>${esc(v.venue.trim() || cat + " edition")}</span></div><div class="pgrid">`;
  for (const l of LETTERS) h += `<div class="hl">${l}</div>`;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const n = grid[r][c];
      const cls = "cell" + (n === 0 ? " free" : "") + (win.has(r + "," + c) ? " win" : v.marks && v.marks[r][c] && n !== 0 ? " mk" : "");
      if (n === 0) h += `<div class="${cls}"><span>BLAZE<br>FREE</span></div>`;
      else {
        const a = v.questions[n - 1]?.[1] ?? "";
        h += `<div class="${cls}"><i>${n}</i><span class="${sizeClass(a)}">${esc(a)}</span></div>`;
      }
    }
  }
  h += `</div><div class="pf"><span>${cat} · Game ${v.gameId}</span><b>Card ${cardId(v.gameId, no)}</b></div></div>`;
  return h;
}
