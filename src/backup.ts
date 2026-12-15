// Automatische Backups: Namensmuster, Tagesprüfung, Rotation (14 behalten) und ZIP-Packen/Entpacken
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { formatLimitMb, IMPORT_LIMITS, inspectZipSafety, type ZipLimitOverrides } from "./limits.ts";

export const BACKUP_KEEP_COUNT = 14;

export interface BackupEntry {
  name: string;
  size: number;
}

const BACKUP_NAME_RE = /^amky-(\d{4})-(\d{2})-(\d{2})-(\d{2})(\d{2})(?:-(\d{2}))?\.zip$/;

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Prüft, ob ein Dateiname exakt dem Amky-Backup-Muster entspricht (ohne Pfadbestandteile). */
export function isBackupFilename(name: string): boolean {
  return BACKUP_NAME_RE.test(name);
}

/** Erzeugt amky-JJJJ-MM-TT-HHMM.zip in Ortszeit; bei Kollision in derselben Minute mit Sekunden. */
export function formatBackupName(now: Date, existing: readonly string[] = []): string {
  const taken = new Set(existing);
  const base =
    `amky-${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}` +
    `-${pad2(now.getHours())}${pad2(now.getMinutes())}`;
  const primary = `${base}.zip`;
  if (!taken.has(primary)) return primary;
  for (let sec = now.getSeconds(); sec < 100; sec++) {
    const candidate = `${base}-${pad2(sec)}.zip`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}-${pad2(now.getSeconds())}.zip`;
}

/** true, solange für das heutige Ortsdatum noch kein Backup existiert. */
export function shouldRunDailyBackup(existing: readonly string[], now: Date): boolean {
  const prefix = `amky-${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}-`;
  return !existing.some((name) => isBackupFilename(name) && name.startsWith(prefix));
}

/** Gibt die ältesten Backup-Dateien zurück, die über `keep` hinausgehen. Fremde Dateien werden nie gewählt. */
export function backupsToDelete(names: readonly string[], keep = BACKUP_KEEP_COUNT): string[] {
  const valid = names.filter(isBackupFilename).sort();
  if (valid.length <= keep) return [];
  return valid.slice(0, valid.length - keep);
}

/** Lesbare deutsche Datumsangabe für die Backup-Liste in den Einstellungen. */
export function formatBackupDate(name: string): string {
  const match = BACKUP_NAME_RE.exec(name);
  if (!match) return name;
  const [, year, month, day, hour, minute, second] = match;
  return `${day}.${month}.${year}, ${hour}:${minute}${second ? `:${second}` : ""}`;
}

export function formatBackupSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  const mb = kb / 1024;
  return mb < 1024 ? `${mb.toFixed(1)} MB` : `${(mb / 1024).toFixed(1)} GB`;
}

/** Nur JSON-Dateien unter inhalte/ oder fortschritt/ (ohne .stversions, ohne Audio/Material/..). */
export function isSafeBackupEntryPath(path: string): boolean {
  const normalized = path.replaceAll("\\", "/");
  if (!normalized || normalized.startsWith("/") || !/\.json$/i.test(normalized)) return false;
  const parts = normalized.split("/");
  if (parts.length < 2) return false;
  if (parts[0] !== "inhalte" && parts[0] !== "fortschritt") return false;
  if (parts[0] === "fortschritt" && parts.length !== 2) return false;
  return parts.every((part) => part.length > 0 && part !== "." && part !== ".." && part !== ".stversions");
}

/** Packt nur gültige JSON-Dateien aus inhalte/ und fortschritt/ in ein ZIP. */
export function createBackupZip(files: Record<string, string>): Uint8Array {
  const entries: Record<string, Uint8Array> = {};
  for (const [path, content] of Object.entries(files)) {
    const clean = path.replaceAll("\\", "/");
    if (isSafeBackupEntryPath(clean)) {
      entries[clean] = strToU8(content);
    }
  }
  return zipSync(entries, { level: 6 });
}

/** Entpackt ein Backup-ZIP und lehnt unerlaubte, zu grosse oder beschädigte Einträge komplett ab. */
export function readBackupZip(bytes: Uint8Array, limits: ZipLimitOverrides = {}): Record<string, string> {
  const preCheck = inspectZipSafety(bytes, limits);
  if (preCheck) throw new Error(preCheck);

  const maxUncompressed = limits.maxUncompressedBytes ?? IMPORT_LIMITS.maxZipUncompressedBytes;
  const raw = unzipSync(bytes);
  const result: Record<string, string> = {};
  let totalBytes = 0;
  for (const [path, data] of Object.entries(raw)) {
    totalBytes += data.byteLength;
    if (totalBytes > maxUncompressed) {
      throw new Error(`Das Backup-Archiv ist entpackt zu gross (erlaubt sind höchstens ${formatLimitMb(maxUncompressed)}).`);
    }
    const clean = path.replaceAll("\\", "/");
    if (clean.endsWith("/")) continue; // Ordner-Einträge überspringen
    if (!isSafeBackupEntryPath(clean)) {
      throw new Error(`Ungültiger Eintrag im Backup: ${path}`);
    }
    result[clean] = strFromU8(data);
  }
  return result;
}
