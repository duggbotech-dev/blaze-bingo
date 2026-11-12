import { range } from "./rng";
import type { Grid } from "./cards";

export type Pattern = "line" | "corners" | "full";
export type Cell = [row: number, col: number];

export const PATTERNS: Record<Pattern, string> = {
  line: "Any line",
  corners: "Four corners",
  full: "Full house",
};

export interface WinResult {
  win: boolean;
  /** The cells of the winning set (empty when there is no win). */
  cells: Cell[];
  /** marks[row][col] is true for the free square and every called number. */
  marks: boolean[][];
  /** Number of marked squares out of 25, including the free square. */
  count: number;
}

export function checkWin(grid: Grid, called: ReadonlySet<number>, pattern: Pattern): WinResult {
  const m = grid.map((r) => r.map((n) => n === 0 || called.has(n)));
  const all: Cell[] = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) all.push([r, c]);
  const ok = (cells: Cell[]) => cells.every(([r, c]) => m[r][c]);
  let sets: Cell[][] = [];
  if (pattern === "line") {
    for (let i = 0; i < 5; i++) {
      sets.push(range(0, 4).map((c): Cell => [i, c]));
      sets.push(range(0, 4).map((r): Cell => [r, i]));
    }
    sets.push(range(0, 4).map((i): Cell => [i, i]));
    sets.push(range(0, 4).map((i): Cell => [i, 4 - i]));
  } else if (pattern === "corners") {
    sets = [[[0, 0], [0, 4], [4, 0], [4, 4]]];
  } else {
    sets = [all];
  }
  const hit = sets.find(ok);
  return { win: !!hit, cells: hit || [], marks: m, count: all.filter(([r, c]) => m[r][c]).length };
}
