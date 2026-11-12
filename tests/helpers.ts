import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseBank, type Banks } from "../src/engine/questions";

const read = (name: string) => readFileSync(resolve(__dirname, "../data", name), "utf8");

export function factoryBanks(): Banks {
  return {
    NG: parseBank(read("questions-nigeria.txt")),
    AF: parseBank(read("questions-africa.txt")),
    WD: parseBank(read("questions-world.txt")),
  };
}

/** Values produced by running the prototype's own functions (reference/blaze-bingo.html). */
export const golden = JSON.parse(readFileSync(resolve(__dirname, "prototype-golden.json"), "utf8"));
