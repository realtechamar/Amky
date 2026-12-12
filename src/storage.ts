// Verbindung zu den Rust-Commands in src-tauri/src/storage.rs
import type { Chapter } from "./format.ts";
import type { StoredFile } from "./library.ts";

export type { StoredFile };

type Invoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;

function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  const tauri = (window as { __TAURI__?: { core: { invoke: Invoke } } }).__TAURI__;
  if (!tauri) return Promise.reject("Speichern geht bisher nur in der Desktop-App.");
  return tauri.core.invoke<T>(command, args);
}

const place = ({ topic, subtopic, chapter }: Chapter) => ({ topic, subtopic, chapter });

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

/** Fragt nach dem Speicherort und kopiert das Audio dorthin; null = abgebrochen */
export const saveAudio = (path: string) => call<string | null>("save_audio", { path });

/** Öffnet Google AI Studio (TTS) im Browser. */
export const openTtsPage = () => call<void>("open_tts_page");

/** Gibt den Pfad der gespeicherten Datei zurück. */
export const saveChapter = (chapter: Chapter, json: string, replace: boolean) =>
  call<string>("save_chapter", { ...place(chapter), json, replace });
