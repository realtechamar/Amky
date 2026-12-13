// Speichern und Laden: in der App über Rust (src-tauri/src/storage.rs), im Browser über IndexedDB
import type { Chapter } from "./format.ts";
import type { ChapterPlace, StoredFile } from "./library.ts";
import { tauri } from "./platform.ts";

export type { StoredFile };

async function call<T>(command: string, args: Record<string, unknown> = {}): Promise<T> {
  const app = tauri();
  if (app) return app.invoke<T>(command, args);
  const commands = (await import("./storage-web.ts")).webCommands as unknown as
    Record<string, (args: Record<string, unknown>) => Promise<T>>;
  return commands[command](args);
}

const place = ({ topic, subtopic, chapter }: ChapterPlace) => ({ topic, subtopic, chapter });

export const getDataDir = () => call<string>("get_data_dir");

export const setDataDir = (path: string) => call<string>("set_data_dir", { path });

/** `name` ist null, solange das Gerät noch keinen hat. `used`: Für den Namen gibt es schon Fortschritt. */
export const getDevice = () =>
  call<[name: string | null, suggestion: string, used: boolean]>("get_device");

/** Gibt den gespeicherten Namen zurück; null = schon vergeben, erst nachfragen und bestätigen */
export const setDeviceName = (name: string, confirmed: boolean) =>
  call<string | null>("set_device_name", { name, confirmed });

/** Alle gespeicherten Kapiteldateien. */
export const listChapters = () => call<StoredFile[]>("list_chapters");

/** Inhalt der gespeicherten Datei oder null, wenn es das Kapitel noch nicht gibt. */
export const loadChapter = (chapter: Chapter) =>
  call<string | null>("load_chapter", place(chapter));

/** Eigene Fortschrittsdatei (null = noch keine) und die der anderen Geräte. */
export const loadProgress = () =>
  call<[own: string | null, others: StoredFile[]]>("load_progress");

/** Schreibt die Fortschrittsdatei dieses Geräts. */
export const saveProgress = (json: string) => call<void>("save_progress", { json });

/** Liest eine Datei aus `bilder/` oder `audio/`. */
export const readMedia = (path: string) => call<ArrayBuffer>("read_media", { path });

const CHUNK_BYTES = 256 * 1024;

/** Legt eine Datei in `bilder/` oder `audio/` ab, eine vorhandene wird ersetzt. */
export async function saveMedia(path: string, file: Blob): Promise<void> {
  if (!tauri()) return call("save_media", { path, bytes: await file.arrayBuffer() });
  // In Stücken, damit grosse Audios nicht mehrfach ganz im RAM liegen
  for (let start = 0; start === 0 || start < file.size; start += CHUNK_BYTES) {
    const end = start + CHUNK_BYTES;
    const bytes = Array.from(new Uint8Array(await file.slice(start, end).arrayBuffer()));
    await call("save_media", { path, bytes, first: start === 0, last: end >= file.size });
  }
}

/** Fragt nach dem Speicherort und kopiert das Audio dorthin; null = abgebrochen */
export const saveAudio = (path: string) => call<string | null>("save_audio", { path });

/** Speichert eine Export-Datei (ZIP oder CSV); auf iPhone über „Teilen“ in Dateien. */
export const saveExportFile = (fileName: string, bytes: Uint8Array, mimeType: string) =>
  call<string | null>("save_export_file", {
    fileName,
    bytes: tauri() ? Array.from(bytes) : bytes,
    mimeType,
  });

/** Öffnet Google AI Studio (TTS) im Browser. */
export const openTtsPage = () => call<void>("open_tts_page");

/** Gibt den Pfad der gespeicherten Datei zurück. */
export const saveChapter = (chapter: Chapter, json: string, replace: boolean) =>
  call<string>("save_chapter", { ...place(chapter), json, replace });

/** Verschiebt ein Kapitel in einen anderen Ordner. `path`: Datei relativ zu `inhalte/` */
export async function moveChapter(path: string, to: ChapterPlace): Promise<void> {
  const json = (await listChapters()).find(([file]) => file === path)?.[1];
  if (!json) throw `${path}: Datei ist nicht mehr da.`;
  const moved = { ...JSON.parse(json.replace(/^\uFEFF/, "")), ...place(to) };
  await call("move_chapter", { ...place(to), path, json: JSON.stringify(moved, null, 2) });
}

/** Speichert ein bearbeitetes Kapitel, auch unter neuem Namen. `path`: bisherige Datei relativ zu `inhalte/` */
export const updateChapter = (path: string, chapter: Chapter) =>
  call<void>("move_chapter", { ...place(chapter), path, json: JSON.stringify(chapter, null, 2) });

/** Löscht ein Kapitel. `path`: Datei relativ zu `inhalte/` */
export const deleteChapter = (path: string) => call<void>("delete_chapter", { path });

/** Löscht eine Datei aus `bilder/`, `audio/` oder `material/dateien/`. */
export const deleteMedia = (path: string) => call<void>("delete_media", { path });

/** Alle Material-JSON-Dateien aus `material/`. */
export const listMaterials = () => call<StoredFile[]>("list_materials");

/** Speichert einen Material-Eintrag als eigene Datei `material/<id>.json`. */
export const saveMaterial = (id: string, json: string) => call<void>("save_material", { id, json });

/** Löscht einen Material-Eintrag (`material/<id>.json`). */
export const deleteMaterial = (id: string) => call<void>("delete_material", { id });

/** Öffnet eine gespeicherte Materialdatei (z. B. PDF) im Standardprogramm bzw. Browser. */
export const openMaterialFile = (path: string) => call<void>("open_material_file", { path });

/** Öffnet einen http/https-Link im Standardbrowser. */
export const openExternalUrl = (url: string) => call<void>("open_url", { url });

/** Backup-Ordner und vorhandene `amky-*.zip`-Backups (neueste zuerst). */
export const listBackups = () => call<[dir: string, backups: [name: string, size: number][]]>("list_backups");

/** Erstellt ein Backup von `inhalte/` und `fortschritt/` und rotiert auf die letzten 14. */
export const createBackup = (name: string) => call<[name: string, size: number]>("create_backup", { name });

/** Sichert zuerst den aktuellen Stand unter `safetyName` und stellt dann `name` wieder her. */
export const restoreBackup = (name: string, safetyName: string) =>
  call<[restoredFiles: number, safetyBackup: string]>("restore_backup", { name, safetyName });
