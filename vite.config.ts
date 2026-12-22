import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import { prepareLessons, preparePreinstalled } from "./src/lesson-prepare.ts";

/** Prüft src/vorinstalliert/ und lerninhalte/, damit keine fehlerhafte Datei ausgeliefert wird. */
function lessonCheck(): Plugin {
  return {
    name: "amky-lerninhalte",
    apply: "build",
    buildStart() {
      const preFiles = readdirSync("src/vorinstalliert", { withFileTypes: true })
        .filter((entry) => entry.isFile() && /\.json$/i.test(entry.name))
        .map((entry) => [`src/vorinstalliert/${entry.name}`, readFileSync(`src/vorinstalliert/${entry.name}`, "utf8")]);
      const pre = preparePreinstalled(Object.fromEntries(preFiles));
      if (pre.errors.length > 0) this.error(`Fehler im Ordner src/vorinstalliert:\n${pre.errors.join("\n")}`);

      const files = readdirSync("lerninhalte", { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => `${entry.parentPath}/${entry.name}`.replaceAll("\\", "/"))
        .filter((file) => !/\.md$/i.test(file) && !/\/(\.[^/]*|desktop\.ini|thumbs\.db)$/i.test(file));
      const isJson = (file: string) => /\.json$/i.test(file);
      const isMedia = (file: string) => /\.(mp3|wav|png|jpe?g|gif|webp|svg)$/i.test(file);
      const texts = files.filter(isJson).map((file) => [file, readFileSync(file, "utf8")]);
      const { lessons, errors, warnings } = prepareLessons(Object.fromEntries(texts), files.filter(isMedia));
      for (const file of files) {
        if (!isJson(file) && !isMedia(file)) errors.push(`${file}: Erlaubt sind JSON, MP3, WAV und Bilder.`);
      }
      for (const warning of warnings) this.warn(warning);
      if (errors.length > 0) this.error(`Fehler im Ordner lerninhalte:\n${errors.join("\n")}`);
      this.info(`Vorinstallierte Kapitel: ${pre.lessons.length}, optionale Kapitel: ${lessons.length}`);
    },
  };
}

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
        // Mitgelieferte Audios und Bilder kopiert die App beim ersten Start selbst in ihren Speicher.
        .filter((file) => !/^assets\/.*\.(mp3|wav|png|jpe?g|gif|webp|svg)$/i.test(file))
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
  plugins: [lessonCheck(), serviceWorker()],
  server: {
    // Tauri erwartet genau diesen Port (siehe devUrl in tauri.conf.json)
    port: 1420,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**"] },
  },
});
