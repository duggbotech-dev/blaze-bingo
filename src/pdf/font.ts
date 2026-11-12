// jsPDF's built-in Helvetica cannot draw ₦ or letters such as ọ and ũ, so the
// PDFs embed Noto Sans, bundled with the app (no network needed).
import type { jsPDF } from "jspdf";

export const FONT = "NotoSans";

export interface FontData {
  /** Base64-encoded TTF files. */
  regular: string;
  bold: string;
}

export function registerFonts(doc: jsPDF, fonts: FontData): void {
  doc.addFileToVFS("NotoSans-Regular.ttf", fonts.regular);
  doc.addFont("NotoSans-Regular.ttf", FONT, "normal");
  doc.addFileToVFS("NotoSans-Bold.ttf", fonts.bold);
  doc.addFont("NotoSans-Bold.ttf", FONT, "bold");
  doc.setFont(FONT, "normal");
}

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

let cached: Promise<FontData> | null = null;

/** Loads the bundled font files from the app's own assets (cached after first use). */
export function loadFonts(): Promise<FontData> {
  return (cached ??= (async () => {
    const [r, b] = await Promise.all([
      import("../assets/fonts/NotoSans-Regular.ttf?url"),
      import("../assets/fonts/NotoSans-Bold.ttf?url"),
    ]);
    const [regular, bold] = await Promise.all(
      [r.default, b.default].map(async (url) => toBase64(await (await fetch(url)).arrayBuffer())),
    );
    return { regular, bold };
  })());
}
