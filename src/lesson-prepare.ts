// Prüft den Ordner lerninhalte/ und ordnet jeder Lerndatei ihre Audios und Bilder zu.
// Läuft beim Bauen (vite.config.ts) und beim Start der App.
import { parseChapter, type Chapter } from "./format.ts";
import { allIds, findIdClash, formatPath, mediaPaths, samePlace, titles } from "./library.ts";

export interface Lesson {
  /** Pfad im Projekt */
  path: string;
  chapter: Chapter;
  json: string;
  /** Woher und wohin im Datenordner die Audios und Bilder kopiert werden */
  media: [source: string, target: string][];
}

interface Prepared {
  lessons: Lesson[];
  /** Muss behoben werden, sonst bricht der Bau ab. */
  errors: string[];
  /** Nur ein Hinweis, z. B. wenn es ein Audio noch nicht gibt */
  warnings: string[];
}

const normal = (text: string) => text.normalize("NFC").toLowerCase();
const folderOf = (path: string) => path.slice(0, path.lastIndexOf("/") + 1);
const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);
const withoutEnding = (path: string) => path.replace(/\.[^./]+$/, "");
const asFolder = (title: string) => title.replace(/[<>:"/\\|?*\p{Cc}]/gu, "_").replace(/^[. ]+|[. ]+$/g, "") || "_";

export function prepareLessons(files: Record<string, string>, mediaFiles: string[]): Prepared {
  const lessons: Lesson[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];
  const unused = new Set(mediaFiles);
  const sources = new Map<string, string>();

  for (const [path, text] of Object.entries(files)) {
    let json = text.replace(/^\uFEFF/, "");
    const result = parseChapter(json);
    if (!result.ok) {
      errors.push(...result.errors.map((error) => `${path}: ${error}`));
      continue;
    }
    let { chapter } = result;
    const others = lessons.map((lesson) => lesson.chapter);
    const same = others.some((other) => samePlace(other, chapter));
    const clash = same ? `Das Kapitel „${formatPath(titles(chapter))}“ gibt es doppelt.` : findIdClash(chapter, others);
    if (clash) {
      errors.push(`${path}: ${clash}`);
      continue;
    }

    // Ohne „audio“ in der Lerndatei gilt das Audio (MP3 oder WAV) mit demselben Namen im selben Ordner.
    const twin = mediaFiles.find((file) =>
      /\.(mp3|wav)$/i.test(file) && normal(withoutEnding(file)) === normal(withoutEnding(path)));
    if (chapter.audio === undefined && twin) {
      const folder = [chapter.topic, chapter.subtopic].map(asFolder).join("/");
      chapter = { ...chapter, audio: `audio/${folder}/${nameOf(twin)}` };
      json = JSON.stringify(chapter, null, 2);
    }

    const media: Lesson["media"] = [];
    for (const target of mediaPaths([chapter])) {
      const matches = mediaFiles.filter((file) => normal(nameOf(file)) === normal(nameOf(target)));
      const source = matches.find((file) => folderOf(file) === folderOf(path)) ??
        matches.find((file) => normal(file).endsWith(`/${normal(target)}`)) ??
        (matches.length === 1 ? matches[0] : undefined);
      if (!source) {
        (matches.length > 0 ? errors : warnings).push(matches.length > 0
          ? `${path}: „${nameOf(target)}“ gibt es mehrmals. Lege die richtige Datei neben die Lerndatei.`
          : `${path}: „${nameOf(target)}“ fehlt im Ordner lerninhalte.`);
        continue;
      }
      if ((sources.get(normal(target)) ?? source) !== source) {
        errors.push(`${path}: „${target}“ ist in zwei Kapiteln eine andere Datei. Benenne eine davon um.`);
        continue;
      }
      sources.set(normal(target), source);
      unused.delete(source);
      media.push([source, target]);
    }
    lessons.push({ path, chapter, json, media });
  }

  for (const file of unused) {
    errors.push(`${file}: Keine Lerndatei gehört dazu. Gib beiden denselben Namen, z. B. netzwerke.json und netzwerke.mp3.`);
  }
  return { lessons, errors, warnings };
}

export const PREINSTALLED_FOLDER = "Vorinstalliert";

/** Ordnet ein vorinstalliertes Kapitel für den Import in den Ordner „Vorinstalliert“ ein. */
export function placePreinstalledChapter(chapter: Chapter): Chapter {
  if (chapter.topic === PREINSTALLED_FOLDER) return chapter;
  return {
    ...chapter,
    topic: PREINSTALLED_FOLDER,
    subtopic: `${chapter.topic} – ${chapter.subtopic}`,
  };
}

/** Prüft die unveränderten Dateien in src/vorinstalliert/ gegen lernapp-v1 und bereitet den Import vor. */
export function preparePreinstalled(files: Record<string, string>): { lessons: Lesson[]; errors: string[] } {
  const lessons: Lesson[] = [];
  const errors: string[] = [];

  for (const [path, text] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
    const result = parseChapter(text);
    if (!result.ok) {
      errors.push(...result.errors.map((error) => `${path}: ${error}`));
      continue;
    }
    const placed = placePreinstalledChapter(result.chapter);
    const others = lessons.map((lesson) => lesson.chapter);
    const same = others.some((other) => samePlace(other, placed));
    const clash = same ? `Das Kapitel „${formatPath(titles(placed))}“ gibt es doppelt.` : findIdClash(placed, others);
    if (clash) {
      errors.push(`${path}: ${clash}`);
      continue;
    }
    lessons.push({
      path,
      chapter: placed,
      json: JSON.stringify(placed, null, 2),
      media: [],
    });
  }

  return { lessons, errors };
}

export const lessonIdsOf = (lessons: Lesson[]) => new Set(lessons.flatMap(({ chapter }) => allIds(chapter)));
