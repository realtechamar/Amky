import { defineConfig } from "vite";

export default defineConfig({
  // Rust-Fehler im Terminal nicht überdecken
  clearScreen: false,
  server: {
    // Tauri erwartet genau diesen Port (siehe devUrl in tauri.conf.json)
    port: 1420,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**"] },
  },
});
