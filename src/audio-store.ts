// Gemeinsame Audio-Speicherlogik für Audio-Ansicht und Editor:
// Validierung, sicherer Dateipfad, Speichern mit Rollback und Aufräumen alter Dateien.
import type { Chapter } from "./format.ts";
import { t } from "./i18n.ts";
import { unusedMedia, type Library } from "./library.ts";
import { checkAudioFileLimit, IMPORT_LIMITS } from "./limits.ts";
import { deleteMedia, saveMedia, updateChapter } from "./storage.ts";
import type { Place } from "./topic.ts";

export interface AudioStorageAdapter {
  getLibrary: () => Library;
  reload: () => Promise<void>;
  saveMedia: (path: string, file: Blob) => Promise<void>;
  updateChapter: (chapterPath: string, chapter: Chapter) => Promise<void>;
  deleteMedia: (path: string) => Promise<void>;
}

const AUDIO_FILE_RE = /\.(mp3|wav)$/i;

/** Prüft, ob die gewählte Datei eine nicht-leere MP3- oder WAV-Datei innerhalb des Grössenlimits ist. */
export function isValidAudioFile(name: string, size: number): boolean {
  return AUDIO_FILE_RE.test(name) && size > 0 && size <= IMPORT_LIMITS.maxAudioBytes;
}

/**
 * Erzeugt immer einen neuen Dateinamen unter `audio/`: Das alte Audio kann zu anderen Kapiteln
 * gehören, und Updates mitgelieferter Audios dürfen eigene Aufnahmen nicht überschreiben.
 */
export function newAudioPath(
  { topic, chapter }: Pick<Chapter, "topic" | "chapter">,
  fileName: string,
  uuid: () => string = () => crypto.randomUUID(),
): string {
  const safe = (title: string) =>
    [...title.normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, "-")].slice(0, 40).join("").replace(/^-|-$/g, "") || "eigen";
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "mp3";
  return `audio/${safe(topic)}/${safe(chapter)}-${uuid().slice(0, 8)}.${ext}`;
}

/** Standard-Adapter für die laufende App (Desktop, Android, PWA). */
export function placeAudioAdapter(place: Place): AudioStorageAdapter {
  return {
    getLibrary: () => place.library(),
    reload: () => place.reload(),
    saveMedia,
    updateChapter,
    deleteMedia,
  };
}

/**
 * Fügt einem Kapitel ein Audio hinzu oder ersetzt das vorhandene.
 * Speichert zuerst die Mediendatei, dann das Kapitel; räumt bei Fehler bzw. Erfolg sauber auf.
 */
export async function attachChapterAudio(
  adapter: AudioStorageAdapter,
  chapterPath: string,
  original: Chapter,
  file: File,
  uuid: () => string = () => crypto.randomUUID(),
): Promise<Chapter> {
  const sizeError = checkAudioFileLimit(file.name, file.size);
  if (sizeError) throw new Error(sizeError);
  if (!isValidAudioFile(file.name, file.size)) {
    throw new Error(t("err.audioInvalid", { name: file.name }));
  }
  const nextPath = newAudioPath(original, file.name, uuid);
  const updated: Chapter = { ...original, audio: nextPath };

  await adapter.saveMedia(nextPath, file);
  try {
    await adapter.updateChapter(chapterPath, updated);
  } catch (error) {
    await adapter.deleteMedia(nextPath).catch(() => {});
    throw error;
  }

  await adapter.reload();
  const library = adapter.getLibrary();
  for (const stale of unusedMedia(library, [original], library.chapters)) {
    await adapter.deleteMedia(stale).catch(() => {});
  }
  return updated;
}
