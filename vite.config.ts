import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

const empty = resolve(__dirname, "src/empty.ts");

export default defineConfig({
  clearScreen: false,
  server: { port: 1420, strictPort: true },
  resolve: {
    // jsPDF lazily imports these for HTML/SVG rendering, which we never use.
    alias: { html2canvas: empty, dompurify: empty, canvg: empty },
  },
  build: {
    // macOS uses the system Safari webview, which can be several years old
    target: ["es2020", "safari13"],
    rollupOptions: {
      input: { main: resolve(__dirname, "index.html"), tv: resolve(__dirname, "tv.html") },
    },
  },
  test: { include: ["tests/**/*.test.ts"] },
});
