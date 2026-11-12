import * as app from "../app";
import { CATS, letterOf, type BankCode } from "../engine/cards";
import {
  MAX_ANSWER_LEN, WARN_ANSWER_LEN, bankToCsv, bankToTxt, hasErrors, parseBank, parseCsv, validateBank,
  type BankIssue, type QA,
} from "../engine/questions";
import { chooseSavePath, pickTextFile, writeText } from "../platform";
import { $, confirmDialog, errText, esc, setMsg } from "./dom";

type View = "GAME" | BankCode;

/** Unsaved edits per category. A category is "dirty" while it has a draft. */
const drafts: Partial<Record<BankCode, QA[]>> = {};
/** Row being edited in the form, or null when the form adds a new question. */
let editing: number | null = null;
const MAX_ISSUES_SHOWN = 8;

const view = (): View => $<HTMLSelectElement>("#qCat").value as View;
const working = (code: BankCode): QA[] => drafts[code] ?? app.banks()[code];
const factoryAnswers = (code: BankCode) => new Set(app.FACTORY[code].map((q) => q[1].toLowerCase()));

/** Starts (or continues) editing a category and returns its draft. */
function draft(code: BankCode): QA[] {
  return (drafts[code] ??= app.banks()[code].map(([q, a]): QA => [q, a]));
}

function resetForm(): void {
  editing = null;
  $<HTMLInputElement>("#edQ").value = "";
  $<HTMLInputElement>("#edA").value = "";
}

function renderForm(): void {
  const a = $<HTMLInputElement>("#edA").value.trim();
  const len = [...a].length;
  const lenEl = $("#edLen");
  lenEl.textContent = len ? `(${len}/${MAX_ANSWER_LEN})` : "";
  lenEl.className = len > MAX_ANSWER_LEN ? "msg err" : len > WARN_ANSWER_LEN ? "msg warn" : "";
  $("#edLabel").textContent = editing === null ? "Add a question" : `Editing row ${editing + 1}`;
  $("#edSave").textContent = editing === null ? "Add" : "Update";
  $("#edCancel").hidden = editing === null;
}

function renderIssues(issues: BankIssue[]): void {
  const box = $("#bankIssues");
  const sorted = [...issues].sort((a, b) => (a.level === b.level ? a.row - b.row : a.level === "error" ? -1 : 1));
  box.hidden = sorted.length === 0;
  box.innerHTML =
    sorted
      .slice(0, MAX_ISSUES_SHOWN)
      .map((i) => `<li class="${i.level}">${i.row >= 0 ? "Row " + (i.row + 1) + ": " : ""}${esc(i.message)}</li>`)
      .join("") + (sorted.length > MAX_ISSUES_SHOWN ? `<li class="more">…and ${sorted.length - MAX_ISSUES_SHOWN} more</li>` : "");
}

export function renderQuestions(): void {
  const v = view();
  const term = ($<HTMLInputElement>("#qSearch").value || "").toLowerCase();
  const matches = (q: QA) => !term || (q[0] + " " + q[1]).toLowerCase().includes(term);
  const editor = $("#editor");
  const table = $("#qTable");

  if (v === "GAME") {
    editor.hidden = true;
    const rows = app.QS.map((q, i) => ({ q, label: letterOf(i + 1) + " " + (i + 1) })).filter((r) => matches(r.q));
    $("#qCount").textContent = `${rows.length} shown`;
    table.innerHTML =
      "<tr><th>#</th><th>Question</th><th>Answer</th></tr>" +
      rows.map((r) => `<tr><td>${r.label}</td><td>${esc(r.q[0])}</td><td class="a">${esc(r.q[1])}</td></tr>`).join("");
    return;
  }

  editor.hidden = false;
  const bank = working(v);
  const dirty = !!drafts[v];
  const issues = dirty ? validateBank(bank, factoryAnswers(v)) : [];
  const level = new Map<number, BankIssue["level"]>();
  for (const i of issues) if (i.row >= 0 && level.get(i.row) !== "error") level.set(i.row, i.level);

  const rows = bank.map((q, i) => ({ q, i })).filter((r) => matches(r.q));
  $("#qCount").textContent = `${rows.length} of ${bank.length} shown`;
  table.innerHTML =
    "<tr><th>#</th><th>Question</th><th>Answer</th><th></th></tr>" +
    (rows.length
      ? rows
          .map(({ q, i }) => {
            const cls = level.get(i) === "error" ? "bad" : level.get(i) === "warning" ? "warn" : i === editing ? "cur" : "";
            return `<tr class="${cls}"><td>${i + 1}</td><td>${esc(q[0])}</td><td class="a">${esc(q[1])}</td><td class="act"><button class="btn small" data-edit="${i}">Edit</button><button class="btn small danger" data-del="${i}">Delete</button></td></tr>`;
          })
          .join("")
      : '<tr><td class="empty" colspan="4">No questions match.</td></tr>');

  $<HTMLButtonElement>("#bankSave").disabled = !dirty;
  $<HTMLButtonElement>("#bankDiscard").disabled = !dirty;
  $<HTMLButtonElement>("#bankRestore").disabled = !app.isCustomised(v) && !dirty;
  renderIssues(issues);
  renderForm();
  if (dirty) {
    const errors = issues.filter((i) => i.level === "error").length;
    setMsg(
      $("#bankMsg"),
      errors ? "err" : "warn",
      errors
        ? `Unsaved changes. ${errors} problem${errors === 1 ? "" : "s"} must be fixed before you can save.`
        : "Unsaved changes. Press “Save changes” to keep them.",
    );
  } else if (!$("#bankMsg").classList.contains("ok")) {
    setMsg($("#bankMsg"), "", app.isCustomised(v) ? `${CATS[v]} has been edited on this laptop.` : `${CATS[v]} is using the default questions.`);
  }
}

function submitForm(): void {
  const v = view();
  if (v === "GAME") return;
  const qEl = $<HTMLInputElement>("#edQ");
  const aEl = $<HTMLInputElement>("#edA");
  const q = qEl.value.trim();
  const a = aEl.value.trim();
  const msg = $("#bankMsg");
  if (!q || !a) return setMsg(msg, "err", "Type both a question and an answer.");
  if (q.includes("|") || a.includes("|")) return setMsg(msg, "err", 'The "|" character is not allowed in questions or answers.');
  const bank = draft(v);
  if (editing !== null && editing < bank.length) bank[editing] = [q, a];
  else {
    bank.push([q, a]);
    $<HTMLInputElement>("#qSearch").value = "";
  }
  const added = editing === null;
  resetForm();
  setMsg(msg, "", "");
  renderQuestions();
  if (added) {
    const scroller = $("#qTable").parentElement;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
    qEl.focus();
  }
}

function saveBank(): void {
  const v = view();
  if (v === "GAME" || !drafts[v]) return;
  const bank = drafts[v] as QA[];
  if (hasErrors(validateBank(bank, factoryAnswers(v)))) return renderQuestions();
  delete drafts[v];
  resetForm();
  setMsg($("#bankMsg"), "ok", `Saved ${bank.length} ${CATS[v]} questions. Existing games keep their own questions. New games will use these.`);
  app.saveBank(v, bank);
}

async function discard(): Promise<void> {
  const v = view();
  if (v === "GAME" || !drafts[v]) return;
  if (!(await confirmDialog("Discard changes?", `Your unsaved changes to the ${CATS[v]} questions will be lost.`, "Discard"))) return;
  delete drafts[v];
  resetForm();
  setMsg($("#bankMsg"), "", "");
  renderQuestions();
}

async function restore(): Promise<void> {
  const v = view();
  if (v === "GAME") return;
  if (!(await confirmDialog("Restore default questions?", `All edits to the ${CATS[v]} category will be removed and the original ${app.FACTORY[v].length} questions will come back. Existing games keep their own questions.`, "Restore defaults"))) return;
  delete drafts[v];
  resetForm();
  setMsg($("#bankMsg"), "ok", `${CATS[v]} is back to the default questions.`);
  app.restoreDefaultBank(v);
}

async function importBank(): Promise<void> {
  const v = view();
  if (v === "GAME") return;
  const msg = $("#bankMsg");
  try {
    const file = await pickTextFile([{ name: "Questions (CSV or TXT)", extensions: ["csv", "txt"] }]);
    if (!file) return;
    const rows = /\.csv$/i.test(file.name) ? parseCsv(file.text) : parseBank(file.text);
    if (!rows.length) return setMsg(msg, "err", "That file has no questions in it. Use one Question|Answer per line (TXT) or two columns (CSV).");
    const current = working(v).length;
    if (!(await confirmDialog("Replace questions?", `Replace the ${current} ${CATS[v]} questions with the ${rows.length} from this file? Nothing is saved until you press “Save changes”.`, "Replace"))) return;
    drafts[v] = rows;
    resetForm();
    setMsg(msg, "", "");
    renderQuestions();
  } catch (e) {
    setMsg(msg, "err", "Could not read that file: " + errText(e));
  }
}

async function exportBank(kind: "csv" | "txt"): Promise<void> {
  const v = view();
  if (v === "GAME") return;
  const msg = $("#bankMsg");
  try {
    const name = `blaze-bingo-questions-${CATS[v].toLowerCase()}.${kind}`;
    const path = await chooseSavePath(name, [{ name: kind.toUpperCase(), extensions: [kind] }]);
    if (!path) return;
    const bank = working(v);
    await writeText(path, kind === "csv" ? bankToCsv(bank) : bankToTxt(bank));
    setMsg(msg, "ok", `Exported ${bank.length} questions to ${path}`);
  } catch (e) {
    setMsg(msg, "err", "Could not export: " + errText(e));
  }
}

export function initQuestions(): void {
  $<HTMLSelectElement>("#qCat").onchange = () => {
    resetForm();
    setMsg($("#bankMsg"), "", "");
    renderQuestions();
  };
  $<HTMLInputElement>("#qSearch").oninput = renderQuestions;
  $<HTMLInputElement>("#edA").oninput = renderForm;
  $("#edSave").onclick = submitForm;
  for (const id of ["#edQ", "#edA"])
    $<HTMLInputElement>(id).onkeydown = (e) => {
      if (e.key === "Enter") submitForm();
    };
  $("#edCancel").onclick = () => {
    resetForm();
    renderQuestions();
  };
  $("#bankSave").onclick = saveBank;
  $("#bankDiscard").onclick = () => void discard();
  $("#bankRestore").onclick = () => void restore();
  $("#bankImport").onclick = () => void importBank();
  $("#bankExportCsv").onclick = () => void exportBank("csv");
  $("#bankExportTxt").onclick = () => void exportBank("txt");

  $("#qTable").onclick = (e) => {
    const v = view();
    if (v === "GAME") return;
    const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-edit],[data-del]");
    if (!btn) return;
    if (btn.dataset.edit !== undefined) {
      editing = Number(btn.dataset.edit);
      const [q, a] = working(v)[editing];
      $<HTMLInputElement>("#edQ").value = q;
      $<HTMLInputElement>("#edA").value = a;
      renderQuestions();
      $<HTMLInputElement>("#edQ").focus();
    } else {
      draft(v).splice(Number(btn.dataset.del), 1);
      resetForm();
      setMsg($("#bankMsg"), "", "");
      renderQuestions();
    }
  };
}
