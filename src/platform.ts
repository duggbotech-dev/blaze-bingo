// Thin layer over the Tauri plugins. Every function has a plain-browser fallback
// so the UI can also be run with `npm run dev` outside the desktop shell.

export const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export interface FileFilter {
  name: string;
  extensions: string[];
}

function browserDownload(name: string, data: Uint8Array | string, mime: string): void {
  const blob = new Blob([data as BlobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Asks the user where to save. Returns the chosen path, or null if cancelled. */
export async function chooseSavePath(defaultName: string, filters: FileFilter[]): Promise<string | null> {
  if (!isTauri) return defaultName;
  const { save } = await import("@tauri-apps/plugin-dialog");
  return save({ defaultPath: defaultName, filters });
}

export async function writeBytes(path: string, data: Uint8Array): Promise<void> {
  if (!isTauri) return browserDownload(path, data, "application/pdf");
  const { writeFile } = await import("@tauri-apps/plugin-fs");
  await writeFile(path, data);
}

export async function writeText(path: string, text: string): Promise<void> {
  if (!isTauri) return browserDownload(path, text, "text/plain;charset=utf-8");
  const { writeTextFile } = await import("@tauri-apps/plugin-fs");
  await writeTextFile(path, text);
}

/** Lets the user pick a text file and returns its name and contents, or null if cancelled. */
export async function pickTextFile(filters: FileFilter[]): Promise<{ name: string; text: string } | null> {
  if (isTauri) {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const path = await open({ multiple: false, directory: false, filters });
    if (typeof path !== "string") return null;
    const { readTextFile } = await import("@tauri-apps/plugin-fs");
    return { name: path, text: await readTextFile(path) };
  }
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = filters.flatMap((f) => f.extensions.map((e) => "." + e)).join(",");
    input.onchange = async () => {
      const f = input.files?.[0];
      resolve(f ? { name: f.name, text: await f.text() } : null);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}

/** Opens a saved file in the OS default app (the PDF viewer, for the host to press Print). */
export async function openPath(path: string): Promise<void> {
  if (!isTauri) return;
  const { openPath: open } = await import("@tauri-apps/plugin-opener");
  await open(path);
}

export async function revealPath(path: string): Promise<void> {
  if (!isTauri) return;
  const { revealItemInDir } = await import("@tauri-apps/plugin-opener");
  await revealItemInDir(path);
}

export async function toggleFullscreen(fallbackEl: HTMLElement): Promise<boolean> {
  if (isTauri) {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const w = getCurrentWindow();
    const next = !(await w.isFullscreen());
    await w.setFullscreen(next);
    return next;
  }
  if (document.fullscreenElement) {
    await document.exitFullscreen();
    return false;
  }
  await fallbackEl.requestFullscreen?.();
  return true;
}

export async function exitFullscreen(): Promise<void> {
  if (isTauri) {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    await getCurrentWindow().setFullscreen(false);
  } else if (document.fullscreenElement) await document.exitFullscreen();
}
