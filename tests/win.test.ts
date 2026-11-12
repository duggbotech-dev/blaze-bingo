import { describe, expect, it } from "vitest";
import { makeCard } from "../src/engine/cards";
import { checkWin } from "../src/engine/win";

const grid = makeCard("NG-4821", 12);
const nums = (cells: [number, number][]) => new Set(cells.map(([r, c]) => grid[r][c]).filter((n) => n !== 0));
const idx = [0, 1, 2, 3, 4];

describe("checkWin: line", () => {
  it("wins on each row", () => {
    for (const r of idx) {
      const res = checkWin(grid, nums(idx.map((c) => [r, c])), "line");
      expect(res.win).toBe(true);
      expect(res.cells).toEqual(idx.map((c) => [r, c]));
    }
  });
  it("wins on each column", () => {
    for (const c of idx) {
      const res = checkWin(grid, nums(idx.map((r) => [r, c])), "line");
      expect(res.win).toBe(true);
      expect(res.cells).toEqual(idx.map((r) => [r, c]));
    }
  });
  it("wins on both diagonals", () => {
    expect(checkWin(grid, nums(idx.map((i) => [i, i])), "line").cells).toEqual(idx.map((i) => [i, i]));
    expect(checkWin(grid, nums(idx.map((i) => [i, 4 - i])), "line").cells).toEqual(idx.map((i) => [i, 4 - i]));
  });
  it("uses the free square", () => {
    // middle row needs only 4 called numbers
    const called = nums(idx.map((c) => [2, c]));
    expect(called.size).toBe(4);
    expect(checkWin(grid, called, "line").win).toBe(true);
  });
  it("does not win with nothing or with four in a row", () => {
    const none = checkWin(grid, new Set(), "line");
    expect(none).toMatchObject({ win: false, cells: [], count: 1 });
    const four = nums([[0, 0], [0, 1], [0, 2], [0, 3]]);
    expect(checkWin(grid, four, "line")).toMatchObject({ win: false, count: 5 });
  });
  it("ignores numbers that are not on the card", () => {
    const onCard = new Set(grid.flat());
    const others = new Set(Array.from({ length: 75 }, (_, i) => i + 1).filter((n) => !onCard.has(n)));
    expect(checkWin(grid, others, "line")).toMatchObject({ win: false, count: 1 });
  });
});

describe("checkWin: corners", () => {
  const corners: [number, number][] = [[0, 0], [0, 4], [4, 0], [4, 4]];
  it("wins with all four corners", () => {
    expect(checkWin(grid, nums(corners), "corners")).toMatchObject({ win: true, cells: corners });
  });
  it("does not win with three corners or with a full line", () => {
    expect(checkWin(grid, nums(corners.slice(0, 3)), "corners").win).toBe(false);
    expect(checkWin(grid, nums(idx.map((c) => [0, c])), "corners").win).toBe(false);
  });
});

describe("checkWin: full house", () => {
  it("wins only when all 24 numbers are called", () => {
    const all = new Set(grid.flat().filter((n) => n !== 0));
    const res = checkWin(grid, all, "full");
    expect(res).toMatchObject({ win: true, count: 25 });
    expect(res.cells).toHaveLength(25);
    const missing = new Set(all);
    missing.delete(grid[4][4]);
    expect(checkWin(grid, missing, "full")).toMatchObject({ win: false, count: 24 });
  });
  it("a line alone is not a full house", () => {
    expect(checkWin(grid, nums(idx.map((c) => [0, c])), "full").win).toBe(false);
  });
});
