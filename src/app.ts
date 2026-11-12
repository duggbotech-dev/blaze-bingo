// Application state and game actions. No DOM here: the UI modules subscribe to changes.
import nigeriaTxt from "../data/questions-nigeria.txt?raw";
import africaTxt from "../data/questions-africa.txt?raw";
import worldTxt from "../data/questions-world.txt?raw";
import { ID_RE, newId, type BankCode, type CatCode } from "./engine/cards";
import { gameQuestions, parseBank, type Banks, type QA } from "./engine/questions";
import { range, shuffle } from "./engine/rng";
import type { Pattern } from "./engine/win";
import { store, type CustomBanks, type GameMap, type GameRecord, type RoundState } from "./store";

export const DEFAULT_VENUE = "Blaze";

/** The bundled data/*.txt files: the factory defaults. */
export const FACTORY: Banks = {
  NG: parseBank(nigeriaTxt),
  AF: parseBank(africaTxt),
  WD: parseBank(worldTxt),
};

let custom: CustomBanks = {};
let games: GameMap = {};
/** Live round state. Mutate only through the actions below. */
export let S: RoundState;
/** The current game's 75 questions (its snapshot). Index 0 = number 1. */
export let QS: QA[] = [];

type Listener = () => void;
const listeners = new Set<Listener>();
export const onChange = (fn: Listener): void => void listeners.add(fn);
const notify = () => listeners.forEach((fn) => fn());

const freshOrder = () => shuffle(range(1, 75), Math.random);
const saveState = () => void store.set("state", S);
const saveGames = () => void store.set("games", games);

export const banks = (): Banks => ({
  NG: custom.NG ?? FACTORY.NG,
  AF: custom.AF ?? FACTORY.AF,
  WD: custom.WD ?? FACTORY.WD,
});
export const isCustomised = (code: BankCode): boolean => !!custom[code];
export const called = (): Set<number> => new Set(S.order.slice(0, S.pos + 1));
export const currentNumber = (): number | null => (S.pos >= 0 ? S.order[S.pos] : null);
export const currentGame = (): GameRecord | undefined => games[S.gameId];
export const recentGames = (): GameRecord[] =>
  Object.values(games).sort((a, b) => b.createdAt - a.createdAt);

function validOrder(order: unknown): order is number[] {
  return Array.isArray(order) && order.length === 75 && new Set(order).size === 75 && order.every((n) => Number.isInteger(n) && n >= 1 && n <= 75);
}

/** Makes sure `id` has a snapshot. Returns true if one had to be rebuilt from the bank. */
function ensureSnapshot(id: string, venue: string): boolean {
  const existing = games[id];
  if (existing && Array.isArray(existing.questions) && existing.questions.length === 75) return false;
  games[id] = {
    id,
    createdAt: Date.now(),
    venue,
    cardsPrinted: existing?.cardsPrinted ?? 0,
    questions: gameQuestions(id, banks()),
    regenerated: true,
  };
  saveGames();
  return true;
}

export async function init(): Promise<void> {
  const [state, savedGames, savedBanks] = await Promise.all([store.get("state"), store.get("games"), store.get("banks")]);
  custom = savedBanks ?? {};
  games = savedGames ?? {};
  if (state && ID_RE.test(state.gameId)) {
    S = {
      gameId: state.gameId,
      venue: typeof state.venue === "string" ? state.venue : DEFAULT_VENUE,
      pattern: state.pattern === "corners" || state.pattern === "full" ? state.pattern : "line",
      order: validOrder(state.order) ? state.order : freshOrder(),
      pos: Number.isInteger(state.pos) && state.pos >= -1 && state.pos <= 74 ? state.pos : -1,
      revealed: !!state.revealed,
      muted: !!state.muted,
    };
    ensureSnapshot(S.gameId, S.venue);
  } else {
    S = { gameId: "", venue: DEFAULT_VENUE, pattern: "line", order: [], pos: -1, revealed: false, muted: false };
    startGame(freeId("NG"));
  }
  QS = games[S.gameId].questions;
  saveState();
}

function freeId(cat: CatCode): string {
  let id = newId(cat);
  for (let i = 0; i < 50 && games[id]; i++) id = newId(cat);
  return id;
}

function startGame(id: string): void {
  games[id] = { id, createdAt: Date.now(), venue: S.venue, cardsPrinted: 0, questions: gameQuestions(id, banks()) };
  saveGames();
  switchTo(id);
}

function switchTo(id: string): void {
  S.gameId = id;
  S.order = freshOrder();
  S.pos = -1;
  S.revealed = false;
  QS = games[id].questions;
  saveState();
}

/** Creates a brand-new game and snapshots its 75 questions. */
export function createGame(cat: CatCode): string {
  const id = freeId(cat);
  startGame(id);
  notify();
  return id;
}

/**
 * Loads a Game ID. If it has no snapshot (e.g. typed from an old printout) the
 * questions are rebuilt from the current bank and `regenerated` is true.
 */
export function loadGame(id: string): { regenerated: boolean } {
  const known = !!games[id];
  const regenerated = ensureSnapshot(id, S.venue);
  if (known && games[id].venue) S.venue = games[id].venue;
  switchTo(id);
  notify();
  return { regenerated };
}

export function setVenue(venue: string): void {
  S.venue = venue.slice(0, 40);
  const g = games[S.gameId];
  if (g) {
    g.venue = S.venue;
    saveGames();
  }
  saveState();
  notify();
}

export function next(): boolean {
  if (S.pos >= 74) return false;
  S.pos++;
  S.revealed = false;
  saveState();
  notify();
  return true;
}

export function back(): void {
  if (S.pos < 0) return;
  S.pos--;
  S.revealed = true;
  saveState();
  notify();
}

export function reveal(): void {
  if (S.pos < 0) return;
  S.revealed = !S.revealed;
  saveState();
  notify();
}

/** Reshuffles and clears the called numbers. Same Game ID, so printed cards still work. */
export function newRound(): void {
  S.order = freshOrder();
  S.pos = -1;
  S.revealed = false;
  saveState();
  notify();
}

export function setPattern(p: Pattern): void {
  S.pattern = p;
  saveState();
  notify();
}

export function setMuted(muted: boolean): void {
  S.muted = muted;
  saveState();
  notify();
}

/** Remembers the highest card number saved to PDF for the current game. */
export function recordPrinted(lastCardNo: number): void {
  const g = games[S.gameId];
  if (!g) return;
  g.cardsPrinted = Math.max(g.cardsPrinted || 0, lastCardNo);
  saveGames();
  notify();
}

/** Saves an edited bank. Existing game snapshots are untouched. */
export function saveBank(code: BankCode, bank: QA[]): void {
  custom = { ...custom, [code]: bank.map(([q, a]): QA => [q.trim(), a.trim()]) };
  void store.set("banks", custom);
  notify();
}

export function restoreDefaultBank(code: BankCode): void {
  const rest = { ...custom };
  delete rest[code];
  custom = rest;
  void store.set("banks", custom);
  notify();
}
