export const $ = <T extends HTMLElement = HTMLElement>(sel: string): T => {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error("Missing element " + sel);
  return el;
};

export const esc = (s: unknown): string =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export type MsgKind = "ok" | "err" | "warn" | "";

export function setMsg(el: HTMLElement, kind: MsgKind, text: string): void {
  el.className = "msg" + (kind ? " " + kind : "");
  el.textContent = text;
}

export const errText = (e: unknown): string => (e instanceof Error ? e.message : String(e));

let modalOpen = false;
export const isModalOpen = (): boolean => modalOpen;

/** In-app confirm dialog (webview `confirm()` is not reliable across platforms). */
export function confirmDialog(title: string, text: string, okLabel = "OK"): Promise<boolean> {
  const modal = $("#modal");
  const ok = $<HTMLButtonElement>("#modalOk");
  const cancel = $<HTMLButtonElement>("#modalCancel");
  $("#modalTitle").textContent = title;
  $("#modalText").textContent = text;
  ok.textContent = okLabel;
  modal.hidden = false;
  modalOpen = true;
  ok.focus();
  return new Promise((resolve) => {
    const done = (v: boolean) => {
      modal.hidden = true;
      modalOpen = false;
      ok.onclick = cancel.onclick = modal.onclick = null;
      document.removeEventListener("keydown", onKey, true);
      resolve(v);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        done(false);
      }
    };
    ok.onclick = () => done(true);
    cancel.onclick = () => done(false);
    modal.onclick = (e) => {
      if (e.target === modal) done(false);
    };
    document.addEventListener("keydown", onKey, true);
  });
}
