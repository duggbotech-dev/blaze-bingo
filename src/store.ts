// Persistence. In the desktop app this is tauri-plugin-store (a JSON file in the
// app data folder). In a plain browser it falls back to localStorage.
import { isTauri } from "./platform";
import type { BankCode } from "./engine/cards";
import type { QA } from "./engine/questions";
import type { Pattern } from "./engine/win";

/** The live round: saved on every change so a crash resumes exactly where it was. */
export interface RoundState {
  gameId: string;
  venue: string;
  pattern: Pattern;
  /** This round's calling order: a shuffle of 1..75. */
  order: number[];
  /** Index into `order` of the current call, -1 before the first call. */
  pos: number;
  revealed: boolean;
  muted: boolean;
}

/** A game's frozen 75 questions, saved when the game is created. */
export interface GameRecord {
  id: string;
  createdAt: number;
  venue: string;
  /** Highest card number saved to PDF so far. */
  cardsPrinted: number;
  questions: QA[];
  /** True when the snapshot was rebuilt from the current bank for a typed-in ID. */
  regenerated?: boolean;
}

export type GameMap = Record<string, GameRecord>;
export type CustomBanks = Partial<Record<BankCode, QA[]>>;

interface Schema {
  state: RoundState;
  games: GameMap;
  banks: CustomBanks;
}

interface Backend {
  get<K extends keyof Schema>(key: K): Promise<Schema[K] | undefined>;
  set<K extends keyof Schema>(key: K, value: Schema[K]): Promise<void>;
}

const FILE = "blaze-bingo.json";

async function tauriBackend(): Promise<Backend> {
  const { load } = await import("@tauri-apps/plugin-store");
  const store = await load(FILE, { autoSave: 150, defaults: {} });
  return {
    get: (key) => store.get(key),
    set: (key, value) => store.set(key, value),
  };
}

function browserBackend(): Backend {
  const k = (key: string) => "blazebingo:" + key;
  return {
    async get(key) {
      try {
        const raw = localStorage.getItem(k(key));
        return raw ? JSON.parse(raw) : undefined;
      } catch {
        return undefined;
      }
    },
    async set(key, value) {
      try {
        localStorage.setItem(k(key), JSON.stringify(value));
      } catch {
        /* storage full or unavailable: keep playing from memory */
      }
    },
  };
}

let backend: Promise<Backend> | null = null;
const be = () => (backend ??= isTauri ? tauriBackend() : Promise.resolve(browserBackend()));

export const store = {
  get: async <K extends keyof Schema>(key: K) => (await be()).get(key),
  set: async <K extends keyof Schema>(key: K, value: Schema[K]) => (await be()).set(key, value),
};
