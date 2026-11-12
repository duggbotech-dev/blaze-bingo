import * as app from "../app";
import { cardId, makeCard, parseCardRef } from "../engine/cards";
import { PATTERNS, checkWin } from "../engine/win";
import { cardHTML } from "./card";
import { $ } from "./dom";

let lastNo: number | null = null;

function show(no: number): void {
  const { S } = app;
  const r = checkWin(makeCard(S.gameId, no), app.called(), S.pattern);
  const res = $("#vResult");
  res.className = "result " + (r.win ? "win" : "lose");
  res.textContent = r.win ? "✔ BINGO! Valid win" : "✘ Not yet";
  $("#vMsg").textContent = `Card ${cardId(S.gameId, no)} · pattern: ${PATTERNS[S.pattern]} · ${r.count}/25 squares marked · ${S.pos + 1} numbers called.`;
  $("#vCard").innerHTML = cardHTML(no, { gameId: S.gameId, venue: S.venue, questions: app.QS, marks: r.marks, win: r.cells });
}

function clear(result: string, cls: string, msg: string): void {
  lastNo = null;
  const res = $("#vResult");
  res.className = "result" + (cls ? " " + cls : "");
  res.textContent = result;
  $("#vMsg").textContent = msg;
  $("#vCard").innerHTML = "";
}

function verify(): void {
  const ref = parseCardRef($<HTMLInputElement>("#vInput").value, app.S.gameId);
  if (!ref.ok) {
    if (ref.reason === "wrong-game")
      clear("Wrong game", "lose", `This card belongs to game ${ref.otherGame}, but the current game is ${app.S.gameId}. It cannot win this game.`);
    else clear("", "", "Enter a card number, for example 12, or the full Card ID printed on the card.");
    return;
  }
  lastNo = ref.no;
  show(ref.no);
}

let shownGame = "";

/** Keeps a checked card up to date as more numbers are called; clears it when the game changes. */
export function renderVerify(): void {
  if (shownGame !== app.S.gameId) {
    shownGame = app.S.gameId;
    clear("", "", "");
    $<HTMLInputElement>("#vInput").value = "";
  } else if (lastNo !== null) show(lastNo);
}

export function initVerify(): void {
  $("#btnVerify").onclick = verify;
  $<HTMLInputElement>("#vInput").onkeydown = (e) => {
    if (e.key === "Enter") verify();
  };
}
