// Keeps the TV window in step with the host window.
// Desktop app: Tauri events. Plain browser: BroadcastChannel.
import { isTauri } from "./platform";

export interface TvState {
  venue: string;
  letter: string;
  number: string;
  question: string;
  answer: string;
  revealed: boolean;
  counter: string;
}

const STATE = "tv-state";
const READY = "tv-ready";
const channel = !isTauri && "BroadcastChannel" in globalThis ? new BroadcastChannel("blaze-bingo-tv") : null;

/** Host → TV: send the current call. */
export async function publishTv(state: TvState): Promise<void> {
  if (isTauri) {
    const { emit } = await import("@tauri-apps/api/event");
    await emit(STATE, state);
  } else channel?.postMessage({ type: STATE, state });
}

/** Host: run `cb` whenever a TV window opens and asks for the current call. */
export async function onTvReady(cb: () => void): Promise<void> {
  if (isTauri) {
    const { listen } = await import("@tauri-apps/api/event");
    await listen(READY, cb);
  } else channel?.addEventListener("message", (e) => e.data?.type === READY && cb());
}

/** TV: receive calls, then tell the host we are ready. */
export async function subscribeTv(cb: (s: TvState) => void): Promise<void> {
  if (isTauri) {
    const { listen, emit } = await import("@tauri-apps/api/event");
    await listen<TvState>(STATE, (e) => cb(e.payload));
    await emit(READY);
  } else {
    channel?.addEventListener("message", (e) => e.data?.type === STATE && cb(e.data.state));
    channel?.postMessage({ type: READY });
  }
}

/** Host: open the TV window, or bring it to the front if it is already open. */
export async function openTvWindow(): Promise<void> {
  if (!isTauri) {
    window.open("tv.html", "blaze-bingo-tv", "width=1280,height=720");
    return;
  }
  const { WebviewWindow } = await import("@tauri-apps/api/webviewWindow");
  const existing = await WebviewWindow.getByLabel("tv");
  if (existing) {
    await existing.setFocus();
    return;
  }
  const win = new WebviewWindow("tv", {
    url: "tv.html",
    title: "Blaze Bingo · TV screen",
    width: 1280,
    height: 720,
    minWidth: 480,
    minHeight: 320,
  });
  await new Promise<void>((resolve, reject) => {
    void win.once("tauri://created", () => resolve());
    void win.once("tauri://error", (e) => reject(new Error(String(e.payload))));
  });
}

/** Host: close the TV window when the main window closes, so the app quits cleanly. */
export async function closeTvWithMain(): Promise<void> {
  if (!isTauri) return;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  const { WebviewWindow } = await import("@tauri-apps/api/webviewWindow");
  await getCurrentWindow().onCloseRequested(async () => {
    const tv = await WebviewWindow.getByLabel("tv");
    await tv?.close().catch(() => undefined);
  });
}
