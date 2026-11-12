import { hash, rngFrom, shuffle, range } from "./rng";

export const LETTERS = ["B", "L", "A", "Z", "E"] as const;

export type CatCode = "NG" | "AF" | "WD" | "MX";
export type BankCode = "NG" | "AF" | "WD";

export const CATS: Record<CatCode, string> = {
  NG: "Nigeria",
  AF: "Africa",
  WD: "World",
  MX: "Mixed",
};
export const BANK_CODES: BankCode[] = ["NG", "AF", "WD"];

export const ID_RE = /^(NG|AF|WD|MX)-\d{4}$/;
const CARD_ID_RE = /^((NG|AF|WD|MX)-\d{4})-(\d+)$/;

/** 5×5 grid of numbers, grid[row][col]. 0 marks the free centre square. */
export type Grid = number[][];

export const letterOf = (n: number): string => LETTERS[Math.floor((n - 1) / 15)];
export const catOf = (gameId: string): CatCode => gameId.slice(0, 2) as CatCode;
export const catName = (gameId: string): string => CATS[catOf(gameId)];

/** Card = 5x5 grid of numbers (0 = free), rebuilt from Game ID + card number. */
export function makeCard(gameId: string, no: number): Grid {
  const rnd = rngFrom(hash(gameId + "#" + no));
  const grid: Grid = [[], [], [], [], []];
  for (let c = 0; c < 5; c++) {
    const nums = shuffle(range(c * 15 + 1, c * 15 + 15), rnd).slice(0, 5);
    for (let r = 0; r < 5; r++) grid[r][c] = nums[r];
  }
  grid[2][2] = 0;
  return grid;
}

export function cardId(gameId: string, no: number): string {
  return gameId + "-" + String(no).padStart(3, "0");
}

/** New random Game ID. Not seeded: only the ID itself needs to be remembered. */
export function newId(cat: CatCode, rnd: () => number = Math.random): string {
  return cat + "-" + (1000 + Math.floor(rnd() * 9000));
}

export type CardRef =
  | { ok: true; no: number }
  | { ok: false; reason: "empty" | "wrong-game"; otherGame?: string };

/** Parses what the host types on the Check winner screen: "12" or "NG-4821-012". */
export function parseCardRef(input: string, currentGameId: string): CardRef {
  const raw = input.trim().toUpperCase();
  const m = raw.match(CARD_ID_RE);
  if (m) {
    if (m[1] !== currentGameId) return { ok: false, reason: "wrong-game", otherGame: m[1] };
    const no = Number(m[3]);
    return no >= 1 ? { ok: true, no } : { ok: false, reason: "empty" };
  }
  if (!/^\d+$/.test(raw)) return { ok: false, reason: "empty" };
  const no = parseInt(raw, 10);
  return no >= 1 ? { ok: true, no } : { ok: false, reason: "empty" };
}
