import * as app from "../app";
import { CATS, ID_RE, catName, catOf, type CatCode } from "../engine/cards";
import { buildCardsPdf, cardsFileName } from "../pdf/cardsPdf";
import { loadFonts } from "../pdf/font";
import { buildHostSheetPdf, hostSheetFileName } from "../pdf/hostSheetPdf";
import { chooseSavePath, isTauri, openPath, revealPath, writeBytes } from "../platform";
import { cardHTML } from "./card";
import { $, confirmDialog, errText, esc, setMsg } from "./dom";

const PDF_FILTER = [{ name: "PDF", extensions: ["pdf"] }];
const RECENT_SHOWN = 20;
let pvNo = 1;
let lastPdfPath = "";
let snapshotWarning = "";
let busy = false;

const fmtDate = (t: number) =>
  new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export function renderSetup(): void {
  const { S } = app;
  const cat = catName(S.gameId);
  $("#hdrId").textContent = S.gameId;
  $("#hdrCat").textContent = cat;
  $("#curId").textContent = S.gameId;
  $("#curCat").textContent = cat;
  $("#curVenue").textContent = S.venue || "—";
  const venue = $<HTMLInputElement>("#venue");
  if (document.activeElement !== venue) venue.value = S.venue;
  const warn = $("#snapWarn");
  warn.hidden = !snapshotWarning;
  warn.textContent = snapshotWarning;
  $("#pvNo").textContent = String(pvNo);
  $("#preview").innerHTML = cardHTML(pvNo, { gameId: S.gameId, venue: S.venue, questions: app.QS });

  const printed = app.currentGame()?.cardsPrinted || 0;
  $("#printedHint").textContent = printed ? `Cards 1 to ${printed} have already been saved for this game.` : "";

  const games = app.recentGames();
  $("#recent").innerHTML =
    "<tr><th>Game ID</th><th>Category</th><th>Created</th><th>Cards saved</th><th></th></tr>" +
    games
      .slice(0, RECENT_SHOWN)
      .map((g) => {
        const cur = g.id === S.gameId;
        return `<tr class="${cur ? "cur" : ""}"><td class="a">${esc(g.id)}</td><td>${CATS[catOf(g.id)]}</td><td>${fmtDate(g.createdAt)}</td><td>${g.cardsPrinted || "—"}</td><td class="act">${
          cur ? '<span class="tag gold">Current</span>' : `<button class="btn small" data-open="${esc(g.id)}">Open</button>`
        }</td></tr>`;
      })
      .join("");
}

async function confirmLeaveRound(action: string): Promise<boolean> {
  if (app.S.pos < 0) return true;
  return confirmDialog(
    "A round is in progress",
    `${action} Game ${app.S.gameId} has ${app.S.pos + 1} numbers called, and that round will be cleared. Cards printed for ${app.S.gameId} will not match a different game.`,
    "Yes, continue",
  );
}

async function openGame(id: string): Promise<void> {
  const msg = $("#setupMsg");
  if (id !== app.S.gameId && !(await confirmLeaveRound("Switch games?"))) return;
  const { regenerated } = app.loadGame(id);
  pvNo = 1;
  hideSaved();
  snapshotWarning = regenerated
    ? "Questions may have changed since these cards were printed. This Game ID had no saved questions on this laptop, so they were rebuilt from the current question bank. Check a printed card against the preview before playing."
    : "";
  setMsg(msg, regenerated ? "warn" : "ok", `Loaded game ${id}. ${regenerated ? "Questions may have changed since these cards were printed." : "Your printed cards will work."}`);
  renderSetup();
}

function hideSaved(): void {
  $("#pdfSaved").hidden = true;
  setMsg($("#pdfMsg"), "", "");
}

function setBusy(on: boolean): void {
  busy = on;
  for (const id of ["#btnPrintCards", "#btnPrintSheet", "#btnNew", "#btnLoad"]) $<HTMLButtonElement>(id).disabled = on;
  document.querySelectorAll<HTMLButtonElement>("#recent button").forEach((b) => (b.disabled = on));
}

function showSaved(path: string, what: string): void {
  lastPdfPath = path;
  setMsg($("#pdfMsg"), "ok", isTauri ? `${what} saved to ${path}` : `${what} downloaded as ${path}`);
  $("#pdfSaved").hidden = !isTauri;
}

async function saveCards(): Promise<void> {
  if (busy) return;
  const { S } = app;
  const countEl = $<HTMLInputElement>("#cardCount");
  const fromEl = $<HTMLInputElement>("#cardFrom");
  const count = Math.min(1000, Math.max(1, parseInt(countEl.value, 10) || 1));
  const from = Math.max(1, parseInt(fromEl.value, 10) || 1);
  countEl.value = String(count);
  fromEl.value = String(from);
  const gameId = S.gameId;
  const venue = S.venue;
  const questions = app.QS;
  const msg = $("#pdfMsg");
  const bar = $("#pdfBar");
  const progress = $("#pdfProgress");
  hideSaved();
  try {
    const path = await chooseSavePath(cardsFileName(gameId, from, count), PDF_FILTER);
    if (!path) return;
    setBusy(true);
    bar.style.width = "0%";
    progress.hidden = false;
    setMsg(msg, "", "Preparing cards…");
    const fonts = await loadFonts();
    const bytes = await buildCardsPdf({
      gameId, venue, questions, from, count, fonts,
      onProgress: (done, total) => {
        bar.style.width = Math.round((done / total) * 100) + "%";
        msg.textContent = `Drawing cards… ${done} of ${total}`;
      },
    });
    msg.textContent = "Saving file…";
    await writeBytes(path, bytes);
    if (gameId === app.S.gameId) app.recordPrinted(from + count - 1);
    showSaved(path, `${count} card${count === 1 ? "" : "s"} (${Math.ceil(count / 4)} page${count <= 4 ? "" : "s"})`);
  } catch (e) {
    setMsg(msg, "err", "Could not save the PDF: " + errText(e));
  } finally {
    progress.hidden = true;
    setBusy(false);
  }
}

async function saveSheet(): Promise<void> {
  if (busy) return;
  const { S } = app;
  const msg = $("#pdfMsg");
  hideSaved();
  try {
    const path = await chooseSavePath(hostSheetFileName(S.gameId), PDF_FILTER);
    if (!path) return;
    setBusy(true);
    setMsg(msg, "", "Preparing host answer sheet…");
    const bytes = buildHostSheetPdf({ gameId: S.gameId, venue: S.venue, questions: app.QS, fonts: await loadFonts() });
    await writeBytes(path, bytes);
    showSaved(path, "Host answer sheet");
  } catch (e) {
    setMsg(msg, "err", "Could not save the PDF: " + errText(e));
  } finally {
    setBusy(false);
  }
}

export function initSetup(): void {
  const msg = $("#setupMsg");
  $<HTMLInputElement>("#venue").oninput = (e) => app.setVenue((e.target as HTMLInputElement).value);

  $("#btnNew").onclick = async () => {
    if (!(await confirmLeaveRound("Start a brand-new game?"))) return;
    const id = app.createGame($<HTMLSelectElement>("#newCat").value as CatCode);
    pvNo = 1;
    snapshotWarning = "";
    hideSaved();
    $<HTMLInputElement>("#cardFrom").value = "1";
    setMsg(msg, "ok", `New game ${id} created. Print cards for it.`);
    renderSetup();
  };

  const load = () => {
    const id = $<HTMLInputElement>("#loadId").value.trim().toUpperCase();
    if (!ID_RE.test(id)) return setMsg(msg, "err", "Game ID looks like NG-4821 (NG, AF, WD or MX, then 4 digits).");
    void openGame(id);
  };
  $("#btnLoad").onclick = load;
  $<HTMLInputElement>("#loadId").onkeydown = (e) => {
    if (e.key === "Enter") load();
  };

  $("#recent").onclick = (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>("[data-open]")?.dataset.open;
    if (id) void openGame(id);
  };

  $("#pvPrev").onclick = () => {
    pvNo = Math.max(1, pvNo - 1);
    renderSetup();
  };
  $("#pvNext").onclick = () => {
    pvNo++;
    renderSetup();
  };

  $("#btnPrintCards").onclick = () => void saveCards();
  $("#btnPrintSheet").onclick = () => void saveSheet();
  $("#btnOpenPdf").onclick = () =>
    void openPath(lastPdfPath).catch((e) => setMsg($("#pdfMsg"), "err", `Could not open the PDF (${errText(e)}). It is saved at ${lastPdfPath}`));
  $("#btnShowPdf").onclick = () =>
    void revealPath(lastPdfPath).catch((e) => setMsg($("#pdfMsg"), "err", `Could not open the folder (${errText(e)}). The file is at ${lastPdfPath}`));
}
