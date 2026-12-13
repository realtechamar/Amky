// Material zu Themen und Unterthemen: Dateien (PDFs usw.), Links und Notizen/Quellen.
// Jeder Eintrag ist eine eigene kleine JSON-Datei (material/<id>.json) – sicher für Syncthing.
import { sameName } from "./library.ts";

export type MaterialKind = "file" | "link" | "note";

export interface MaterialItem {
  format: "amky-material-v1";
  id: string;
  /** [Thema] (Tiefe 1) oder [Thema, Unterthema] (Tiefe 2) */
  path: string[];
  kind: MaterialKind;
  title: string;
  /** Relativer Pfad im Datenordner, z. B. material/dateien/skript-a1b2c3d4.pdf */
  file?: string;
  /** Ursprünglicher Dateiname für die Anzeige */
  fileName?: string;
  /** Nur http:// oder https:// */
  url?: string;
  /** Notiz oder Quellenangabe */
  text?: string;
  createdAt: string;
}

export const MATERIAL_FORMAT = "amky-material-v1";

/** Ausführbare Programme und Skripte dürfen nicht als Material direkt gestartet werden. */
export const BLOCKED_EXTENSIONS = new Set([
  "exe", "msi", "msp", "bat", "cmd", "com", "scr", "pif", "cpl", "dll", "sys",
  "ps1", "psm1", "psd1", "vbs", "vbe", "js", "jse", "mjs", "cjs", "wsf", "wsh", "hta",
  "lnk", "reg", "inf", "jar", "sh", "bash", "zsh", "ksh", "csh", "command", "appimage",
  "deb", "rpm", "dmg", "pkg", "apk", "ipa", "html", "htm", "xhtml",
]);

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNonEmpty = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

/** Prüft, ob eine URL eine gültige http- oder https-Adresse ist (keine file:/javascript:/cmd-Links). */
export function isSafeUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || /[\u0000-\u001F\u007F]/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

/** Prüft, ob ein Dateiname als Material gespeichert und geöffnet werden darf. */
export function isAllowedMaterialFile(fileName: string): boolean {
  const clean = fileName.trim();
  if (!clean || clean.endsWith(".")) return false;
  const parts = clean.split(".");
  if (parts.length < 2) return false;
  const ext = parts.pop()!.toLowerCase();
  if (!ext || !/^[a-z0-9]+$/.test(ext)) return false;
  return !BLOCKED_EXTENSIONS.has(ext);
}

/** Prüft, ob ein gespeicherter Dateipfad sauber in material/dateien/ liegt und erlaubt ist. */
export function isValidMaterialFilePath(path: string): boolean {
  if (!path.startsWith("material/dateien/")) return false;
  const rest = path.slice("material/dateien/".length);
  if (!rest || rest.includes("/") || rest.includes("\\") || rest.includes("..")) return false;
  return isAllowedMaterialFile(rest);
}

/** Erzeugt einen eindeutigen, sicheren Speicherpfad in material/dateien/. */
export function newMaterialFilePath(fileName: string, randomId = crypto.randomUUID().slice(0, 8)): string {
  const parts = fileName.trim().split(".");
  const ext = (parts.pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  const base = parts.join(".").normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
  const stem = [...base].slice(0, 40).join("") || "datei";
  return `material/dateien/${stem}-${randomId}.${ext}`;
}

export function newMaterialId(): string {
  return `mat-${crypto.randomUUID()}`;
}

/** Liest eine Material-JSON-Datei und prüft alle Pflichtfelder. */
export function parseMaterial(json: string): MaterialItem | null {
  let data: unknown;
  try {
    data = JSON.parse(json.replace(/^\uFEFF/, ""));
  } catch {
    return null;
  }
  if (!isObject(data) || data.format !== MATERIAL_FORMAT) return null;
  if (!isNonEmpty(data.id) || !/^[A-Za-z0-9_-]{1,80}$/.test(data.id)) return null;
  if (
    !Array.isArray(data.path) ||
    (data.path.length !== 1 && data.path.length !== 2) ||
    !data.path.every(isNonEmpty)
  ) {
    return null;
  }
  if (data.kind !== "file" && data.kind !== "link" && data.kind !== "note") return null;
  if (!isNonEmpty(data.title)) return null;
  if (typeof data.createdAt !== "string" || Number.isNaN(Date.parse(data.createdAt))) return null;

  const text = typeof data.text === "string" && data.text.trim() ? data.text.trim() : undefined;

  if (data.kind === "file") {
    if (!isNonEmpty(data.file) || !isValidMaterialFilePath(data.file)) return null;
    const fileName = isNonEmpty(data.fileName) ? data.fileName.trim() : data.file.split("/").pop()!;
    return {
      format: MATERIAL_FORMAT,
      id: data.id,
      path: data.path.map((p) => p.trim()),
      kind: "file",
      title: data.title.trim(),
      file: data.file,
      fileName,
      ...(text ? { text } : {}),
      createdAt: data.createdAt,
    };
  }

  if (data.kind === "link") {
    if (!isNonEmpty(data.url) || !isSafeUrl(data.url)) return null;
    return {
      format: MATERIAL_FORMAT,
      id: data.id,
      path: data.path.map((p) => p.trim()),
      kind: "link",
      title: data.title.trim(),
      url: data.url.trim(),
      ...(text ? { text } : {}),
      createdAt: data.createdAt,
    };
  }

  if (!text) return null;
  return {
    format: MATERIAL_FORMAT,
    id: data.id,
    path: data.path.map((p) => p.trim()),
    kind: "note",
    title: data.title.trim(),
    text,
    createdAt: data.createdAt,
  };
}

/** Exakte Ebene: Materialien, die direkt zu diesem Thema oder Unterthema gehören. */
export function materialsAt(materials: readonly MaterialItem[], path: readonly string[]): MaterialItem[] {
  return materials.filter(
    (item) => item.path.length === path.length && path.every((part, i) => sameName(item.path[i], part)),
  );
}

/** Alle Materialien in diesem Ordner und allen Unterordnern darunter (für Umbenennen, Verschieben, Löschen). */
export function materialsUnder(materials: readonly MaterialItem[], path: readonly string[]): MaterialItem[] {
  return materials.filter(
    (item) => item.path.length >= path.length && path.every((part, i) => sameName(item.path[i], part)),
  );
}

/** Passt die Pfade von Materialien an, wenn ein Thema oder Unterthema umbenannt oder verschoben wird. */
export function relocateMaterials(
  materials: readonly MaterialItem[],
  fromPath: readonly string[],
  toPath: readonly string[],
): MaterialItem[] {
  return materialsUnder(materials, fromPath).map((item) => ({
    ...item,
    path: [...toPath, ...item.path.slice(fromPath.length)],
  }));
}

/** Dateien aus entfernten Materialien, die von keinem verbleibenden Material mehr gebraucht werden. */
export function unusedMaterialFiles(
  removed: readonly MaterialItem[],
  remaining: readonly MaterialItem[],
): string[] {
  const stillUsed = new Set(
    remaining.flatMap((item) => (item.file ? [item.file.toLowerCase()] : [])),
  );
  const result = new Set<string>();
  for (const item of removed) {
    if (item.file && !stillUsed.has(item.file.toLowerCase())) result.add(item.file);
  }
  return [...result];
}
