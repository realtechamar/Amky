import { defineConfig } from "vite";

export default defineConfig({
  // Rust-Fehler im Terminal nicht überdecken
  clearScreen: false,
  // KaTeX-Schriften als Dateien: Die CSP erlaubt keine data:-URLs.
  // target: cards.ts wartet mit top-level await auf FSRS.
  build: { assetsInlineLimit: 0, target: "es2022" },
  server: {
    // Tauri erwartet genau diesen Port (siehe devUrl in tauri.conf.json)
    port: 1420,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**"] },
  },
});
