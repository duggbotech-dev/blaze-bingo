import { hash, rngFrom, shuffle } from "./rng";
import { catOf, type BankCode } from "./cards";

/** One trivia item: [question, answer]. */
export type QA = [question: string, answer: string];
export type Banks = Record<BankCode, QA[]>;

export const MIN_BANK_SIZE = 75;
export const MAX_ANSWER_LEN = 25;
export const WARN_ANSWER_LEN = 18;

/** Parses the factory/TXT format: one `Question|Answer` per line. */
export function parseBank(text: string): QA[] {
  const out: QA[] = [];
  for (const line of text.replace(/^﻿/, "").split(/\r?\n/)) {
    if (!line.trim()) continue;
    const i = line.lastIndexOf("|");
    if (i < 0) out.push([line.trim(), ""]);
    else out.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
  }
  return out;
}

export function bankToTxt(bank: QA[]): string {
  return bank.map(([q, a]) => q + "|" + a).join("\n") + "\n";
}

/** Minimal RFC 4180 CSV reader: quoted fields, doubled quotes, commas and newlines in quotes. */
function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else field += ch;
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      rows.push(row); row = [];
    } else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows;
}

/** Parses a two-column CSV (Question, Answer). An optional header row is skipped. */
export function parseCsv(text: string): QA[] {
  const out: QA[] = [];
  for (const [n, r] of csvRows(text).entries()) {
    if (r.every((f) => !f.trim())) continue;
    const q = (r[0] || "").trim();
    const a = (r[1] || "").trim();
    if (n === 0 && q.toLowerCase() === "question" && a.toLowerCase() === "answer") continue;
    out.push([q, a]);
  }
  return out;
}

const csvField = (s: string) => (/[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);

export function bankToCsv(bank: QA[]): string {
  return ["Question,Answer", ...bank.map(([q, a]) => csvField(q) + "," + csvField(a))].join("\r\n") + "\r\n";
}

/** Shuffles the bank and takes the first `n` whose answers are not already in `seen`. */
function pick(bank: QA[], n: number, rnd: () => number, seen: Set<string>): QA[] {
  const out: QA[] = [];
  for (const qa of shuffle(bank.slice(), rnd)) {
    if (out.length >= n) break;
    const key = qa[1].toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(qa);
  }
  return out;
}

/** Game ID -> its fixed 75 questions drawn from the banks. Index 0 = number 1. */
export function gameQuestions(gameId: string, banks: Banks): QA[] {
  const cat = catOf(gameId);
  const rnd = rngFrom(hash(gameId));
  const seen = new Set<string>();
  const pool =
    cat === "MX"
      ? [...pick(banks.NG, 25, rnd, seen), ...pick(banks.AF, 25, rnd, seen), ...pick(banks.WD, 25, rnd, seen)]
      : pick(banks[cat], 75, rnd, seen);
  return shuffle(pool, rnd).map(([q, a]): QA => [q, a]);
}

export interface BankIssue {
  level: "error" | "warning";
  /** Zero-based row the issue belongs to, or -1 for a bank-wide issue. */
  row: number;
  message: string;
}

/**
 * Checks a bank before saving. Errors block the save, warnings do not.
 * `grandfathered` holds lower-cased answers that may exceed the length limit
 * (a few factory answers are longer than 25 characters and already print fine).
 */
export function validateBank(bank: QA[], grandfathered: ReadonlySet<string> = new Set()): BankIssue[] {
  const issues: BankIssue[] = [];
  const firstRow = new Map<string, number>();
  bank.forEach(([q, a], row) => {
    const question = q.trim();
    const answer = a.trim();
    if (!question) issues.push({ level: "error", row, message: "Question is empty." });
    if (!answer) {
      issues.push({ level: "error", row, message: "Answer is empty." });
      return;
    }
    if (question.includes("|") || answer.includes("|"))
      issues.push({ level: "error", row, message: 'The "|" character is not allowed.' });
    const key = answer.toLowerCase();
    const prev = firstRow.get(key);
    if (prev !== undefined)
      issues.push({ level: "error", row, message: `Answer "${answer}" is already used on row ${prev + 1}. Answers must be unique.` });
    else firstRow.set(key, row);
    const len = [...answer].length;
    if (len > MAX_ANSWER_LEN && !grandfathered.has(key))
      issues.push({ level: "error", row, message: `Answer "${answer}" is ${len} characters. The limit is ${MAX_ANSWER_LEN}.` });
    else if (len > WARN_ANSWER_LEN)
      issues.push({ level: "warning", row, message: `Answer "${answer}" is long (${len} characters) and will print small.` });
  });
  if (firstRow.size < MIN_BANK_SIZE)
    issues.push({ level: "error", row: -1, message: `A category needs at least ${MIN_BANK_SIZE} questions with different answers (this one has ${firstRow.size}).` });
  return issues;
}

export const hasErrors = (issues: BankIssue[]): boolean => issues.some((i) => i.level === "error");
