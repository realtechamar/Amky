// Alle gespeicherten Kapitel und ihre Ordnung: Thema → Unterthema → Kapitel
import { parseChapter, type Chapter } from "./format.ts";

/** Pfad und Inhalt einer gespeicherten Datei; null = nicht lesbar */
export type StoredFile = [path: string, json: string | null];

export interface Library {
  chapters: Chapter[];
  /** Dateien, die nicht geladen wurden, mit Grund */
  problems: string[];
}

export interface Folder {
  name: string;
  path: string[];
  chapters: Chapter[];
}

/** Ein Kapitel liegt auf der dritten Ebene und lässt sich nicht weiter öffnen. */
export const CHAPTER_DEPTH = 3;

const compare = new Intl.Collator("de", { numeric: true }).compare;

export const titles = ({ topic, subtopic, chapter }: Chapter) => [topic, subtopic, chapter];

export const formatPath = (path: string[]) => path.join(" › ");

export const allIds = ({ cards, quiz }: Chapter) => [...cards, ...quiz].map(({ id }) => id);

export function buildLibrary(files: StoredFile[]): Library {
  const chapters: Chapter[] = [];
  const problems: string[] = [];
  const sorted = [...files].sort(([a], [b]) => compare(a, b));

  for (const [path, json] of sorted) {
    if (json === null) {
      problems.push(`${path}: Datei ist nicht lesbar.`);
      continue;
    }
    const result = parseChapter(json.replace(/^﻿/, ""));
    if (!result.ok) {
      problems.push(`${path}: ${result.errors.join(" ")}`);
      continue;
    }
    // Der Fortschritt hängt an der id. Zwei Karten mit derselben id würden ihn sich teilen.
    const clash = findIdClash(result.chapter, chapters);
    if (clash) {
      problems.push(`${path}: ${clash}`);
      continue;
    }
    chapters.push(result.chapter);
  }

  chapters.sort((a, b) => {
    const other = titles(b);
    return titles(a).reduce((order, title, i) => order || compare(title, other[i]), 0);
  });
  return { chapters, problems };
}

/** Beschreibt die erste id, die schon in einem anderen Kapitel vorkommt, oder null. */
export function findIdClash(chapter: Chapter, others: Chapter[]): string | null {
  const ids = new Set(allIds(chapter));
  for (const other of others) {
    const id = allIds(other).find((id) => ids.has(id));
    if (id !== undefined) return `id „${id}“ gibt es schon in „${formatPath(titles(other))}“.`;
  }
  return null;
}

/** Alle Kapitel unterhalb eines Pfads, z. B. ["Bash"] = alle Bash-Kapitel. */
export function chaptersIn(chapters: Chapter[], path: string[]): Chapter[] {
  return chapters.filter((chapter) => path.every((name, i) => titles(chapter)[i] === name));
}

/** Die Ordner direkt unterhalb eines Pfads. */
export function foldersIn(chapters: Chapter[], path: string[]): Folder[] {
  const folders = new Map<string, Folder>();
  for (const chapter of chaptersIn(chapters, path)) {
    const name = titles(chapter)[path.length];
    const folder = folders.get(name) ?? { name, path: [...path, name], chapters: [] };
    folder.chapters.push(chapter);
    folders.set(name, folder);
  }
  return [...folders.values()];
}
