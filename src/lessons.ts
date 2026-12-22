// Richtet vorinstallierte Themen (src/vorinstalliert/) beim ersten Start und optionale Lerninhalte (lerninhalte/) ein
import type { Chapter } from "./format.ts";
import { t } from "./i18n.ts";
import { prepareLessons, preparePreinstalled, lessonIdsOf, type Lesson } from "./lesson-prepare.ts";
import { buildLibrary, findIdClash, mediaPaths, titles } from "./library.ts";
import { getDataDir, listChapters, loadChapter, readMedia, saveChapter, saveMedia } from "./storage.ts";

/** Alle `id`s der mitgelieferten Lerninhalte. Daran erkennt die Startseite „Vorinstalliert“. */
export let lessonIds: ReadonlySet<string> = new Set();

export interface PreinstalledStore {
  hasMarker: () => boolean;
  setMarker: () => void;
  existingChapters: () => Promise<Chapter[]>;
  loadChapter: (chapter: Chapter) => Promise<string | null>;
  saveChapter: (chapter: Chapter, json: string, replace: boolean) => Promise<unknown>;
}

/**
 * Importiert die Dateien aus src/vorinstalliert/ beim ersten Start in den Ordner „Vorinstalliert“,
 * aber nur wenn noch nichts importiert wurde. Überschreibt nie vorhandene Daten und setzt einen Merker,
 * damit gelöschte Themen nicht wieder auftauchen.
 */
export async function importPreinstalledOnce(
  files: Record<string, string>,
  store: PreinstalledStore,
): Promise<{ imported: number; errors: string[]; ids: ReadonlySet<string> }> {
  const { lessons, errors } = preparePreinstalled(files);
  const ids = lessonIdsOf(lessons);
  if (lessons.length === 0 || store.hasMarker()) {
    return { imported: 0, errors, ids };
  }

  const existing = await store.existingChapters();
  if (existing.length > 0) {
    // Nutzer hat bereits eigene oder importierte Themen: nichts hinzufügen und Merker setzen.
    store.setMarker();
    return { imported: 0, errors, ids };
  }

  let imported = 0;
  const knownChapters: Chapter[] = [...existing];
  for (const lesson of lessons) {
    try {
      if (findIdClash(lesson.chapter, knownChapters)) continue;
      const alreadyThere = await store.loadChapter(lesson.chapter);
      if (alreadyThere !== null) continue;
      await store.saveChapter(lesson.chapter, lesson.json, false);
      knownChapters.push(lesson.chapter);
      imported++;
    } catch (error) {
      errors.push(t("err.lessonInstall", { name: lesson.chapter.chapter, error: String(error) }));
    }
  }
  store.setMarker();
  return { imported, errors, ids };
}

/**
 * Was mit einer Lerndatei geschieht. `known` ist die Fassung, die dieses Gerät zuletzt kopiert hat:
 * Ist sie unverändert, darf eine korrigierte Fassung sie ersetzen. Gelöschtes kommt nicht zurück.
 */
export function lessonAction(
  shipped: string,
  saved: string | null,
  known: string | undefined,
): "create" | "replace" | "keep" {
  if (saved === null) return known === undefined ? "create" : "keep";
  return saved !== shipped && saved === known ? "replace" : "keep";
}

/**
 * Gibt Meldungen zu Dateien zurück, die sich nicht kopieren liessen.
 * `onCopy` läuft vor dem Kopieren von Audios und Bildern, das kann dauern.
 */
export async function installLessons(onCopy: () => void): Promise<string[]> {
  const { preinstalledFiles, lessonFiles, lessonMedia } = await import("./lesson-files.ts");
  const dataDir = await getDataDir();
  const markerKey = `amky-vorinstalliert-v1:${dataDir}`;

  const pre = await importPreinstalledOnce(preinstalledFiles, {
    hasMarker: () => localStorage.getItem(markerKey) === "1",
    setMarker: () => localStorage.setItem(markerKey, "1"),
    existingChapters: async () => buildLibrary(await listChapters()).chapters,
    loadChapter,
    saveChapter,
  });

  const { lessons, errors: lessonProblems } = prepareLessons(lessonFiles, Object.keys(lessonMedia));
  const problems = [...pre.errors, ...lessonProblems];
  lessonIds = new Set([...pre.ids, ...lessonIdsOf(lessons)]);
  if (lessons.length === 0) return problems;

  // Gilt pro Gerät und Datenordner
  const key = `amky-lektionen:${dataDir}`;
  const known: Record<string, string> = JSON.parse(localStorage.getItem(key) ?? "{}");
  const { chapters } = buildLibrary(await listChapters());

  /** Gibt false zurück, wenn der Nutzer das Kapitel gelöscht hat. */
  async function installChapter({ path, chapter, json }: Lesson): Promise<boolean> {
    const place = JSON.stringify(titles(chapter));
    const others = chapters.filter((other) => JSON.stringify(titles(other)) !== place);
    // Hat der Nutzer das Kapitel verschoben oder umbenannt, gibt es die ids schon.
    if (findIdClash(chapter, others)) {
      known[path] ??= ""; // Löscht er es danach, kommt es nicht zurück.
      return true;
    }
    const saved = await loadChapter(chapter);
    if (known[path] === json) return saved !== null;
    const action = lessonAction(json, saved, known[path]);
    if (action !== "keep") await saveChapter(chapter, json, action === "replace");
    known[path] = action !== "keep" || saved === json ? json : (known[path] ?? "");
    return saved !== null || action === "create";
  }

  let used: Set<string> | undefined;

  async function installMedia(source: string, target: string): Promise<void> {
    const address = lessonMedia[source]; // ändert sich beim Bauen mit dem Inhalt
    if (known[target] === address) return;
    // Hat der Nutzer das Audio ersetzt oder entfernt, braucht es niemand mehr.
    used ??= mediaPaths(buildLibrary(await listChapters()).chapters);
    if (!used.has(target)) return;
    // Beim ersten Mal nichts überschreiben, was schon da ist, z. B. von einem anderen Gerät
    const exists = known[target] === undefined && await readMedia(target).then(() => true, () => false);
    if (!exists) {
      onCopy();
      const response = await fetch(address);
      if (!response.ok) throw new Error(t("err.httpStatus", { status: response.status }));
      await saveMedia(target, await response.blob());
    }
    known[target] = address;
  }

  const attempt = async (name: string, action: () => Promise<void>) => {
    try {
      await action();
    } catch (error) {
      problems.push(t("err.lessonInstall", { name, error: String(error) }));
    } finally {
      localStorage.setItem(key, JSON.stringify(known));
    }
  };
  // Zuerst alle Kapitel: Erst sie sagen, welche Audios und Bilder gebraucht werden.
  const media: Lesson["media"][number][] = [];
  for (const lesson of lessons) {
    await attempt(lesson.chapter.chapter, async () => {
      if (await installChapter(lesson)) media.push(...lesson.media);
    });
  }
  for (const [source, target] of media) await attempt(target, () => installMedia(source, target));
  return problems;
}
