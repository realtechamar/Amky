// Export (lernapp-v1-ZIP inkl. FSRS-Fortschritt & Anki-CSV) sowie Entpacken importierter ZIP-Dateien
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import type { Chapter } from "./format.ts";
import { t } from "./i18n.ts";
import { allIds } from "./library.ts";
import {
  checkAudioFileLimit,
  checkChapterJsonLimit,
  checkMaterialFileLimit,
  formatLimitMb,
  IMPORT_LIMITS,
  inspectZipSafety,
  type ZipLimitOverrides,
} from "./limits.ts";
import { formatProgress, hasProgressData, parseProgress, type Progress } from "./progress.ts";

const LAST_EXPORT_KEY = "amky-letzter-export";
const EXPORT_REMINDER_DAYS = 7;
const MEDIA_EXT_RE = /\.(mp3|wav|png|jpe?g|gif|webp|svg)$/i;

const safeSegment = (text: string) =>
  [...text.normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, "-")]
    .slice(0, 40)
    .join("")
    .replace(/^-|-$/g, "") || "kapitel";

/** Setzt ein CSV-Feld bei Semikolon, Anführungszeichen oder Zeilenumbruch korrekt in Anführungszeichen. */
function escapeCsvField(value: string): string {
  if (/[;"\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

/** Erzeugt eine Anki-kompatible CSV-Datei (Vorderseite;Rückseite, UTF-8, Semikolon). */
export function exportAnkiCsv(chapters: readonly Chapter[]): string {
  const rows: string[] = [];
  for (const chapter of chapters) {
    for (const card of chapter.cards) {
      rows.push(`${escapeCsvField(card.front)};${escapeCsvField(card.back)}`);
    }
  }
  return rows.join("\n");
}

/** Packt Kapitel als `lernapp-v1`-JSONs (optional mit Medien und FSRS-Fortschritt) in ein wiederimportierbares ZIP. */
export function buildExportZip(
  chapters: readonly Chapter[],
  media: Readonly<Record<string, Uint8Array>> = {},
  progress?: Progress | null,
): Uint8Array {
  const entries: Record<string, Uint8Array> = {};
  const usedPaths = new Set<string>();

  for (const chapter of chapters) {
    let path = `inhalte/${safeSegment(chapter.topic)}/${safeSegment(chapter.subtopic)}/${safeSegment(chapter.chapter)}.json`;
    let suffix = 2;
    while (usedPaths.has(path.toLowerCase())) {
      path = `inhalte/${safeSegment(chapter.topic)}/${safeSegment(chapter.subtopic)}/${safeSegment(chapter.chapter)}-${suffix}.json`;
      suffix++;
    }
    usedPaths.add(path.toLowerCase());
    entries[path] = strToU8(JSON.stringify(chapter, null, 2));
  }

  for (const [path, bytes] of Object.entries(media)) {
    const clean = path.replaceAll("\\", "/");
    if (isSafeZipPath(clean)) {
      entries[clean] = bytes;
    }
  }

  if (progress && hasProgressData(progress)) {
    entries["fortschritt/export.json"] = strToU8(formatProgress(progress));
  }

  return zipSync(entries, { level: 6 });
}

export interface ExtractedImport {
  chapters: { name: string; json: string }[];
  media: { name: string; path: string; bytes: Uint8Array }[];
  progress: { name: string; json: string }[];
}

function isSafeZipPath(path: string): boolean {
  if (!path || path.startsWith("/") || path.includes("\\")) return false;
  const parts = path.split("/");
  return parts.every((part) => part.length > 0 && part !== "." && part !== "..");
}

/** Entpackt eine exportierte (oder manuell erstellte) Amky-ZIP-Datei für den Import (mit Zip-Bomben-Schutz). */
export function extractImportZip(
  bytes: Uint8Array,
  limits: ZipLimitOverrides = {},
): ExtractedImport {
  const preCheck = inspectZipSafety(bytes, limits);
  if (preCheck) throw new Error(preCheck);

  const maxFiles = limits.maxFiles ?? IMPORT_LIMITS.maxZipFiles;
  const maxUncompressed = limits.maxUncompressedBytes ?? IMPORT_LIMITS.maxZipUncompressedBytes;

  let seenEntries = 0;
  let seenDeclaredBytes = 0;
  const raw = unzipSync(bytes, {
    filter(file) {
      seenEntries++;
      if (seenEntries > maxFiles) {
        throw new Error(t("err.limitZipCountShort", { max: maxFiles }));
      }
      seenDeclaredBytes += file.originalSize;
      if (seenDeclaredBytes > maxUncompressed) {
        throw new Error(t("err.limitZipUnpackedMax", { max: formatLimitMb(maxUncompressed) }));
      }
      return true;
    },
  });

  const chapters: ExtractedImport["chapters"] = [];
  const media: ExtractedImport["media"] = [];
  const progress: ExtractedImport["progress"] = [];
  let actualUncompressed = 0;

  for (const [rawPath, data] of Object.entries(raw)) {
    actualUncompressed += data.byteLength;
    if (actualUncompressed > maxUncompressed) {
      throw new Error(t("err.limitZipActual", { max: formatLimitMb(maxUncompressed) }));
    }
    const path = rawPath.replaceAll("\\", "/");
    if (path.endsWith("/")) continue;
    const parts = path.split("/");
    if (parts.some((p) => p === "__MACOSX" || p.startsWith("._"))) continue;
    if (!isSafeZipPath(path)) {
      throw new Error(t("err.zipBadPath", { path: rawPath }));
    }
    const name = parts[parts.length - 1];
    if (/\.json$/i.test(name)) {
      const err = checkChapterJsonLimit(name, data.byteLength);
      if (err) throw new Error(err);
      const json = strFromU8(data);
      if (parts[0].toLowerCase() === "fortschritt" || parseProgress(json) !== null) {
        progress.push({ name, json });
      } else {
        chapters.push({ name, json });
      }
    } else if (MEDIA_EXT_RE.test(name)) {
      const err = /\.(mp3|wav)$/i.test(name)
        ? checkAudioFileLimit(name, data.byteLength)
        : checkMaterialFileLimit(name, data.byteLength);
      if (err) throw new Error(err);
      media.push({ name, path, bytes: data });
    }
  }

  return { chapters, media, progress };
}

/** Sicherer datierter Dateiname, z. B. `amky-bash-2026-12-13.zip`. */
export function exportFilename(scopeLabel: string, ext: "zip" | "csv", now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const slug = safeSegment(scopeLabel).toLowerCase();
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return `amky-${slug}-${date}.${ext}`;
}

export function getLastExportDate(): string | null {
  try {
    return localStorage.getItem(LAST_EXPORT_KEY);
  } catch {
    return null;
  }
}

export function markExportDone(now = new Date()): void {
  try {
    localStorage.setItem(LAST_EXPORT_KEY, now.toISOString());
  } catch {
    // ignorieren, falls Speicher gesperrt
  }
}

/** true, wenn noch nie exportiert wurde oder der letzte Export mehr als 7 Tage zurückliegt. */
export function isExportReminderDue(lastExportIso: string | null, now = new Date()): boolean {
  if (!lastExportIso) return true;
  const parsed = Date.parse(lastExportIso);
  if (Number.isNaN(parsed)) return true;
  const ageMs = now.getTime() - parsed;
  return ageMs > EXPORT_REMINDER_DAYS * 24 * 60 * 60 * 1000;
}

/**
 * true, wenn es eigene (erstellte oder importierte) Inhalte gibt oder bereits Karten gelernt wurden.
 * Solange nur unberührte vorinstallierte Beispielthemen vorhanden sind, ist kein Export nötig.
 */
export function hasUserContentToExport(
  chapters: readonly Chapter[],
  lessonIds: ReadonlySet<string>,
  progress: Progress,
): boolean {
  if (Object.keys(progress.cards).length > 0 || Object.keys(progress.days).length > 0) {
    return true;
  }
  return chapters.some((chapter) => allIds(chapter).some((id) => !lessonIds.has(id)));
}

/** Entscheidet, ob der Export-Hinweis auf der Startseite angezeigt werden soll. */
export function shouldShowExportReminder(options: {
  chapters: readonly Chapter[];
  lessonIds: ReadonlySet<string>;
  progress: Progress;
  lastExportIso: string | null;
  dismissed?: boolean;
  now?: Date;
}): boolean {
  if (options.dismissed || options.chapters.length === 0) return false;
  if (!hasUserContentToExport(options.chapters, options.lessonIds, options.progress)) return false;
  return isExportReminderDue(options.lastExportIso, options.now);
}

/** Formatiert das Datum des letzten Exports lesbar. */
export function formatLastExport(lastExportIso: string | null): string {
  if (!lastExportIso) return t("export.never");
  const date = new Date(lastExportIso);
  if (Number.isNaN(date.getTime())) return t("export.never");
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
