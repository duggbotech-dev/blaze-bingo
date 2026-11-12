import * as app from "../app";
import { LETTERS, letterOf } from "../engine/cards";
import { PATTERNS, type Pattern } from "../engine/win";
import { exitFullscreen, isTauri, toggleFullscreen } from "../platform";
import { playCall } from "../sound";
import { onTvReady, openTvWindow, publishTv, type TvState } from "../sync";
import { $, confirmDialog, errText, esc, isModalOpen } from "./dom";

const FIRST_PROMPT = "Press <kbd>Space</kbd> or “Next” to call the first number";

function tvState(): TvState {
  const { S, QS } = app;
  const cur = app.currentNumber();
  return {
    venue: S.venue,
    letter: cur ? letterOf(cur) : "–",
    number: cur ? String(cur) : "?",
    question: cur ? QS[cur - 1][0] : "",
    answer: cur ? QS[cur - 1][1] : "",
    revealed: S.revealed,
    counter: `${S.pos + 1} of 75 called · ${PATTERNS[S.pattern]}`,
  };
}

export function renderCaller(): void {
  const { S, QS } = app;
  const cs = app.called();
  const cur = app.currentNumber();
  let h = "";
  for (let c = 0; c < 5; c++) {
    h += `<div class="bl">${LETTERS[c]}</div>`;
    for (let n = c * 15 + 1; n <= c * 15 + 15; n++) h += `<div class="bn${n === cur ? " cur" : cs.has(n) ? " c" : ""}">${n}</div>`;
  }
  $("#board").innerHTML = h;

  const t = tvState();
  $("#ballL").textContent = t.letter;
  $("#ballN").textContent = t.number;
  const a = $("#aText");
  if (cur) {
    $("#qText").textContent = t.question;
    a.textContent = t.answer;
    a.classList.toggle("hidden", !S.revealed);
  } else {
    $("#qText").innerHTML = FIRST_PROMPT;
    a.innerHTML = "&nbsp;";
    a.classList.add("hidden");
  }
  $("#counter").textContent = t.counter;
  $("#lastfew").innerHTML = S.order
    .slice(Math.max(0, S.pos - 5), Math.max(0, S.pos))
    .reverse()
    .map((n) => `<span>${letterOf(n)} ${n} · ${esc(QS[n - 1][1])}</span>`)
    .join("");
  $<HTMLSelectElement>("#pattern").value = S.pattern;
  $("#btnReveal").textContent = S.revealed && cur ? "Hide answer" : "Reveal answer";
  $("#btnMute").textContent = S.muted ? "Sound: off" : "Sound: on";
  $<HTMLButtonElement>("#btnNext").disabled = S.pos >= 74;
  void publishTv(t).catch(() => undefined);
}

function next(): void {
  if (app.next() && !app.S.muted) playCall();
}

async function fullscreen(): Promise<void> {
  const on = await toggleFullscreen($("#callerWrap")).catch(() => false);
  if (isTauri) document.body.classList.toggle("fs", on);
}

async function leaveFullscreen(): Promise<void> {
  if (!document.body.classList.contains("fs")) return;
  await exitFullscreen().catch(() => undefined);
  document.body.classList.remove("fs");
}

export function initCaller(): void {
  $("#btnNext").onclick = next;
  $("#btnBack").onclick = app.back;
  $("#btnReveal").onclick = app.reveal;
  $("#btnFs").onclick = () => void fullscreen();
  $("#btnMute").onclick = () => app.setMuted(!app.S.muted);
  $("#btnTv").onclick = () =>
    void openTvWindow().catch((e) => {
      $("#counter").textContent = "Could not open the TV window: " + errText(e);
    });
  $("#btnRound").onclick = async () => {
    if (await confirmDialog("Start a new round?", "The same printed cards keep working. The called numbers will be cleared and reshuffled.", "New round")) app.newRound();
  };
  $<HTMLSelectElement>("#pattern").onchange = (e) => app.setPattern((e.target as HTMLSelectElement).value as Pattern);
  void onTvReady(() => void publishTv(tvState()).catch(() => undefined));

  document.addEventListener("keydown", (e) => {
    if (isModalOpen() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!$("#tab-caller").classList.contains("on")) return;
    if (/INPUT|SELECT|TEXTAREA/.test((document.activeElement as HTMLElement | null)?.tagName || "")) return;
    if (e.code === "Space" || e.key === "ArrowRight") {
      e.preventDefault();
      // a focused button would also "click" on Space: drop focus so the key means Next only
      (document.activeElement as HTMLElement | null)?.blur();
      next();
    } else if (e.key === "r" || e.key === "R") app.reveal();
    else if (e.key === "b" || e.key === "B" || e.key === "ArrowLeft") app.back();
    else if (e.key === "f" || e.key === "F") void fullscreen();
    else if (e.key === "Escape") void leaveFullscreen();
  });
}

/** Leaving the Caller tab while fullscreen would hide the navigation: drop out first. */
export const onLeaveCaller = (): void => void leaveFullscreen();
