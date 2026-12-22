// Erzeugt docs/app/ für GitHub Pages automatisch aus dist/:
// 1. Prüft, dass lerninhalte/ keine privaten Dateien enthält.
// 2. Kopiert dist/ nach docs/app/.
// 3. Setzt PWA_CSP (ohne frame-ancestors) als <meta>-Tag in docs/app/index.html ein,
//    weil GitHub Pages keine _headers-Dateien auswertet.
// 4. Aktualisiert docs/app/sw.js mit neuem Cache-Hash über die finalen Dateien.
import { createHash } from "node:crypto";
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { buildMetaCsp, findPrivateLessonFiles, injectMetaCsp } from "./build-pwa.ts";

function collectRelativeFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const prefix = dir.replaceAll("\\", "/") + "/";
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath}/${entry.name}`.replaceAll("\\", "/").slice(prefix.length));
}

function writeServiceWorker(root: string, appDir: string): void {
  const files = collectRelativeFiles(appDir)
    .filter((file) => file !== "sw.js" && !/\.(woff|ttf)$/.test(file))
    .filter((file) => !/^assets\/.*\.(mp3|wav|png|jpe?g|gif|webp|svg)$/i.test(file))
    .sort();
  const template = readFileSync(resolve(root, "src/service-worker.js"), "utf8");
  const hash = createHash("sha256").update(template);
  for (const file of files) hash.update(file).update(readFileSync(resolve(appDir, file)));
  const list = files.map((file) => (file === "index.html" ? "./" : file));
  writeFileSync(
    resolve(appDir, "sw.js"),
    template
      .replace("__VERSION__", hash.digest("hex").slice(0, 12))
      .replace("__FILES__", JSON.stringify(list)),
    "utf8",
  );
}

export function buildDocsApp(root = process.cwd()): void {
  const lessonsDir = resolve(root, "lerninhalte");
  const distDir = resolve(root, "dist");
  const outDir = resolve(root, "docs", "app");

  const privateFiles = findPrivateLessonFiles(collectRelativeFiles(lessonsDir));
  if (privateFiles.length > 0) {
    throw new Error(
      `Abbruch: lerninhalte/ enthält Dateien (${privateFiles.join(", ")}). ` +
        "Für docs/app/ muss lerninhalte/ leer bleiben, damit nichts Privates veröffentlicht wird.",
    );
  }
  if (!existsSync(resolve(distDir, "index.html")) || !existsSync(resolve(distDir, "sw.js"))) {
    throw new Error("dist/ fehlt oder ist unvollständig. Führe zuerst `npm run build` aus.");
  }

  rmSync(outDir, { recursive: true, force: true });
  cpSync(distDir, outDir, { recursive: true });

  const indexPath = resolve(outDir, "index.html");
  const rawHtml = readFileSync(indexPath, "utf8");
  const cspHtml = injectMetaCsp(rawHtml, buildMetaCsp());
  writeFileSync(indexPath, cspHtml, "utf8");

  writeServiceWorker(root, outDir);
  console.log(`GitHub-Pages-PWA fertig: ${outDir} (inkl. Meta-CSP & sw.js)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  buildDocsApp();
}
