import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

/** Schreibt dist/sw.js mit allen Dateien, die die PWA offline braucht. */
function serviceWorker(): Plugin {
  return {
    name: "amky-service-worker",
    apply: "build",
    closeBundle() {
      const files = readdirSync("dist", { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => `${entry.parentPath}/${entry.name}`.replaceAll("\\", "/").replace(/^dist\//, ""))
        // Alle Browser mit Service Worker können woff2, die alten Schriftformate braucht es nicht.
        .filter((file) => file !== "sw.js" && !/\.(woff|ttf)$/.test(file))
        .sort();
      const template = readFileSync("src/service-worker.js", "utf8");
      const hash = createHash("sha256").update(template);
      for (const file of files) hash.update(file).update(readFileSync(`dist/${file}`));
      const list = files.map((file) => (file === "index.html" ? "./" : file));
      writeFileSync("dist/sw.js", template
        .replace("__VERSION__", hash.digest("hex").slice(0, 12))
        .replace("__FILES__", JSON.stringify(list)));
    },
  };
}

export default defineConfig({
  // Relative Pfade: Die PWA läuft auch in einem Unterordner, z. B. auf GitHub Pages.
  base: "./",
  // Rust-Fehler im Terminal nicht überdecken
  clearScreen: false,
  // KaTeX-Schriften als Dateien: Die CSP erlaubt keine data:-URLs.
  // target: cards.ts wartet mit top-level await auf FSRS.
  build: { assetsInlineLimit: 0, target: "es2022" },
  plugins: [serviceWorker()],
  server: {
    // Tauri erwartet genau diesen Port (siehe devUrl in tauri.conf.json)
    port: 1420,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**"] },
  },
});
