import "./styles.css";
import * as app from "./app";
import { closeTvWithMain } from "./sync";
import { initCaller, onLeaveCaller, renderCaller } from "./ui/caller";
import { $ } from "./ui/dom";
import { initQuestions, renderQuestions } from "./ui/questions";
import { initSetup, renderSetup } from "./ui/setup";
import { initVerify, renderVerify } from "./ui/verify";

function renderAll(): void {
  renderSetup();
  renderCaller();
  renderVerify();
  renderQuestions();
}

function initTabs(): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>("nav button");
  buttons.forEach((b) => {
    b.onclick = () => {
      if (b.dataset.tab !== "caller") onLeaveCaller();
      buttons.forEach((x) => x.classList.toggle("on", x === b));
      document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("on", t.id === "tab-" + b.dataset.tab));
      b.blur();
      if (b.dataset.tab === "verify") $<HTMLInputElement>("#vInput").focus();
    };
  });
}

async function start(): Promise<void> {
  await app.init();
  initTabs();
  initSetup();
  initCaller();
  initVerify();
  initQuestions();
  app.onChange(renderAll);
  renderAll();
  void closeTvWithMain();
}

start().catch((e) => {
  const p = document.createElement("p");
  p.className = "msg err";
  p.textContent = "Blaze Bingo could not start: " + (e instanceof Error ? e.message : String(e));
  document.querySelector("main")?.prepend(p);
});
