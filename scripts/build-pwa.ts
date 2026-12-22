// Erzeugt das fertige PWA-Veröffentlichungspaket in pwa-dist/ (für Cloudflare Pages Direct Upload).
// Prüft zuerst, dass lerninhalte/ leer ist (keine privaten Daten öffentlich), kopiert dist/ nach pwa-dist/
// und schreibt _headers mit strenger PWA-CSP und Sicherheitsheadern.
import { cpSync, existsSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const PWA_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob:",
  "media-src 'self' blob:",
  "font-src 'self'",
  "connect-src 'self' blob:",
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

/** PWA-CSP für ein HTML-meta-Tag (ohne frame-ancestors, das dort laut Spezifikation nicht gilt). */
export function buildMetaCsp(csp = PWA_CSP): string {
  return csp
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && !/^frame-ancestors\b/i.test(part))
    .join("; ");
}

/** Setzt die PWA-CSP als meta-Tag direkt nach dem charset-Tag in eine HTML-Datei ein. */
export function injectMetaCsp(html: string, csp = buildMetaCsp()): string {
  const metaTag = `<meta http-equiv="Content-Security-Policy" content="${csp}" />`;
  if (/<meta\s+http-equiv=["']Content-Security-Policy["'][^>]*>/i.test(html)) {
    return html.replace(/<meta\s+http-equiv=["']Content-Security-Policy["'][^>]*>/i, metaTag);
  }
  return html.replace(/(<meta\s+charset=["']UTF-8["']\s*\/?>)/i, `$1\n    ${metaTag}`);
}

export function buildCloudflareHeaders(): string {
  return [
    "/*",
    `  Content-Security-Policy: ${PWA_CSP}`,
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: no-referrer",
    "  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    "  X-Frame-Options: DENY",
    "",
    "/sw.js",
    "  Cache-Control: no-cache",
    "",
  ].join("\n");
}

/** Öffentliche Dateien in lerninhalte/ (keine nötig, da vorinstallierte Themen in src/vorinstalliert/ liegen). */
export const PUBLIC_EXAMPLE_LESSONS = new Set<string>();

/** Findet Dateien in lerninhalte/, die keine Anleitung, kein öffentliches Beispiel und keine Systemdatei sind. */
export function findPrivateLessonFiles(relativePaths: readonly string[]): string[] {
  return relativePaths.filter((p) => {
    const clean = p.replaceAll("\\", "/").replace(/^\/+/, "");
    const base = clean.split("/").pop() ?? clean;
    if (/\.md$/i.test(base)) return false;
    if (base.startsWith(".") || /^(desktop\.ini|thumbs\.db)$/i.test(base)) return false;
    if (PUBLIC_EXAMPLE_LESSONS.has(clean.toLowerCase())) return false;
    return true;
  });
}

function collectRelativeFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath}/${entry.name}`.replaceAll("\\", "/").slice(dir.replaceAll("\\", "/").length + 1));
}

function buildPwaDist(): void {
  const root = process.cwd();
  const lessonsDir = resolve(root, "lerninhalte");
  const distDir = resolve(root, "dist");
  const outDir = resolve(root, "pwa-dist");

  const privateFiles = findPrivateLessonFiles(collectRelativeFiles(lessonsDir));
  if (privateFiles.length > 0) {
    throw new Error(
      `Abbruch: lerninhalte/ enthält Dateien (${privateFiles.join(", ")}). ` +
        "Für die öffentliche PWA muss lerninhalte/ leer bleiben, damit nichts Privates hochgeladen wird.",
    );
  }
  if (!existsSync(resolve(distDir, "index.html")) || !existsSync(resolve(distDir, "sw.js"))) {
    throw new Error("dist/ fehlt oder ist unvollständig. Führe zuerst `npm run build` aus.");
  }

  rmSync(outDir, { recursive: true, force: true });
  cpSync(distDir, outDir, { recursive: true });
  writeFileSync(resolve(outDir, "_headers"), buildCloudflareHeaders(), "utf8");

  console.log(`PWA-Veröffentlichungspaket fertig: ${outDir} (inkl. _headers & sw.js)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  buildPwaDist();
}
