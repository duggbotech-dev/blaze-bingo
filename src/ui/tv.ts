// Entry point of the TV window: shows only the ball, the question and the answer.
import "../styles.css";
import { toggleFullscreen } from "../platform";
import { subscribeTv, type TvState } from "../sync";

const el = (id: string) => document.getElementById(id) as HTMLElement;

function render(s: TvState): void {
  el("tvVenue").textContent = s.venue;
  el("ballL").textContent = s.letter;
  el("ballN").textContent = s.number;
  el("qText").textContent = s.question || "Get your cards ready…";
  const a = el("aText");
  a.textContent = s.answer || " ";
  a.classList.toggle("hidden", !s.revealed || !s.answer);
  el("counter").textContent = s.counter;
}

const fullscreen = () => void toggleFullscreen(document.documentElement).catch(() => undefined);
document.addEventListener("dblclick", fullscreen);
document.addEventListener("keydown", (e) => {
  if (e.key === "f" || e.key === "F") fullscreen();
});
setTimeout(() => el("tvHint").classList.add("gone"), 12_000);

void subscribeTv(render);
