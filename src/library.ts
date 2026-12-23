// Alle gespeicherten Kapitel und ihre Ordnung: Thema → Unterthema → Kapitel
import { parseChapter, type Chapter } from "./format.ts";
import { t, tPlural } from "./i18n.ts";
import { parseMaterial, parseMaterialFolder, type MaterialFolder, type MaterialItem } from "./material.ts";
import { tokenize } from "./text.ts";

/** Pfad und Inhalt einer gespeicherten Datei; null = nicht lesbar */
export type StoredFile = [path: string, json: string | null];

export interface Library {
  chapters: Chapter[];
  /** Wo jedes Kapitel liegt, relativ zu `inhalte/` */
  paths: Map<Chapter, string>;
  /** Material-Einträge (Dateien, Links, Notizen) aus Bibliothek & Themen */
  materials: MaterialItem[];
  /** Eigene Bibliotheks-Ordner (`material/ordner-<id>.json`) */
  materialFolders: MaterialFolder[];
  /** Dateien, die nicht geladen wurden, mit Grund */
  problems: string[];
}

export interface Folder {
  name: string;
  path: string[];
  chapters: Chapter[];
}

export type ChapterPlace = Pick<Chapter, "topic" | "subtopic" | "chapter">;

/** Ein Kapitel liegt auf der dritten Ebene und lässt sich nicht weiter öffnen. */
export const CHAPTER_DEPTH = 3;

const compare = new Intl.Collator("de", { numeric: true }).compare;

export const titles = ({ topic, subtopic, chapter }: ChapterPlace) => [topic, subtopic, chapter];

/** Unter Windows zählt Gross-/Kleinschreibung in Ordnernamen nicht. */
export const sameName = (a: string, b: string) =>
  a.normalize("NFC").toLowerCase() === b.normalize("NFC").toLowerCase();

export const samePlace = (a: ChapterPlace, b: ChapterPlace) =>
  titles(a).every((title, i) => sameName(title, titles(b)[i]));

export const formatPath = (path: string[]) => path.join(" · ");

export const allIds = ({ cards, quiz }: Chapter) => [...cards, ...quiz].map(({ id }) => id);

export function buildLibrary(files: StoredFile[], materialFiles: StoredFile[] = []): Library {
  const chapters: Chapter[] = [];
  const paths = new Map<Chapter, string>();
  const materials: MaterialItem[] = [];
  const materialFolders: MaterialFolder[] = [];
  const problems: string[] = [];
  const sorted = [...files].sort(([a], [b]) => compare(a, b));

  for (const [path, json] of sorted) {
    if (json === null) {
      problems.push(t("err.fileUnreadable", { path }));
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
    paths.set(result.chapter, path);
  }

  for (const [path, json] of [...materialFiles].sort(([a], [b]) => compare(a, b))) {
    if (json === null) {
      problems.push(t("err.fileUnreadable", { path: `material/${path}` }));
      continue;
    }
    const item = parseMaterial(json);
    if (item) {
      materials.push(item);
      continue;
    }
    const folder = parseMaterialFolder(json);
    if (folder) {
      materialFolders.push(folder);
      continue;
    }
    problems.push(t("err.invalidMaterial", { path }));
  }

  chapters.sort((a, b) => {
    const other = titles(b);
    return titles(a).reduce((order, title, i) => order || compare(title, other[i]), 0);
  });
  materials.sort((a, b) => compare(a.title, b.title));
  materialFolders.sort((a, b) => compare(a.name, b.name));
  return { chapters, paths, materials, materialFolders, problems };
}

/** Beschreibt die erste id, die schon in einem anderen Kapitel vorkommt, oder null. */
export function findIdClash(chapter: Chapter, others: Chapter[]): string | null {
  const ids = new Set(allIds(chapter));
  for (const other of others) {
    const id = allIds(other).find((id) => ids.has(id));
    if (id !== undefined) return t("err.idClash", { id, place: formatPath(titles(other)) });
  }
  return null;
}

/**
 * Findet ein *anderes* Kapitel, das bereits alle IDs von `chapter` enthält
 * (z. B. wenn dieselbe Datei in einen anderen Ordner importiert wird).
 */
export function findDuplicateChapter(
  chapter: Chapter,
  others: readonly Chapter[],
): Chapter | null {
  const ids = allIds(chapter);
  if (ids.length === 0) return null;
  for (const other of others) {
    const otherIds = new Set(allIds(other));
    if (ids.every((id) => otherIds.has(id))) return other;
  }
  return null;
}

export interface IdResolution {
  chapter: Chapter;
  /** Anzahl neu vergebener IDs (0 = keine Kollision mit anderen Kapiteln). */
  renamedCount: number;
  /** Zuordnung alte ID → neue ID (z. B. für mitimportierten Fortschritt). */
  idMap: Map<string, string>;
}

/**
 * Vergibt für Karten- und Quiz-IDs, die bereits in einem *anderen* Kapitel vorkommen,
 * automatisch eindeutige neue IDs. Bestehende Kapitel und deren Fortschritt bleiben unberührt.
 */
export function resolveIdCollisions(
  chapter: Chapter,
  others: readonly Chapter[],
): IdResolution {
  const usedByOthers = new Set(others.flatMap(allIds));
  const idMap = new Map<string, string>();
  const hasClash = allIds(chapter).some((id) => usedByOthers.has(id));
  if (!hasClash) {
    return { chapter, renamedCount: 0, idMap };
  }

  const taken = new Set<string>([...usedByOthers, ...allIds(chapter)]);
  const allocate = (originalId: string): string => {
    const base = originalId.slice(0, 100);
    let suffix = 2;
    let candidate = `${base}-${suffix}`;
    while (taken.has(candidate)) {
      suffix++;
      candidate = `${base}-${suffix}`;
    }
    taken.add(candidate);
    idMap.set(originalId, candidate);
    return candidate;
  };

  let renamedCount = 0;
  const cards = chapter.cards.map((card) => {
    if (!usedByOthers.has(card.id)) return card;
    renamedCount++;
    return { ...card, id: allocate(card.id) };
  });
  const quiz = chapter.quiz.map((q) => {
    if (!usedByOthers.has(q.id)) return q;
    renamedCount++;
    return { ...q, id: allocate(q.id) };
  });

  return {
    chapter: { ...chapter, cards, quiz },
    renamedCount,
    idMap,
  };
}

/** Alle Pfade zu Bildern und Audios, die in den Kapiteln vorkommen */
export function mediaPaths(chapters: Chapter[]): Set<string> {
  const paths = new Set<string>();
  for (const { cards, quiz, audio } of chapters) {
    if (audio) paths.add(audio);
    const texts = [
      ...cards.flatMap(({ front, back }) => [front, back]),
      ...quiz.flatMap((q) => (q.type === "choice" ? [q.question, ...q.options] : [q.question])),
    ];
    for (const token of texts.flatMap(tokenize)) {
      if (token.type === "image") paths.add(token.path);
    }
  }
  return paths;
}

/** Audios und Bilder aus `removed`, die kein Kapitel aus `remaining` mehr braucht */
export function unusedMedia({ problems }: Library, removed: Chapter[], remaining: Chapter[]): string[] {
  // Eine Datei, die sich nicht laden liess, könnte sie auch brauchen.
  if (problems.length > 0) return [];
  const used = [...mediaPaths(remaining)];
  return [...mediaPaths(removed)].filter((path) => !used.some((other) => sameName(other, path)));
}

/** Wohin eine importierte Datei gehört: die Pfade in den Kapiteln, die auf ihren Namen enden */
export function mediaPathsFor(fileName: string, chapters: Chapter[]): string[] {
  const normal = (name: string) => name.normalize("NFC").toLowerCase();
  return [...mediaPaths(chapters)].filter(
    (path) => normal(path.split("/").pop()!) === normal(fileName),
  );
}

/** Alle Kapitel unterhalb eines Pfads, z. B. ["Bash"] = alle Bash-Kapitel. */
export function chaptersIn(chapters: Chapter[], path: string[]): Chapter[] {
  return chapters.filter((chapter) => path.every((name, i) => titles(chapter)[i] === name));
}

/** Alles unterhalb eines Pfads als ein Ordner */
export const folderAt = (chapters: Chapter[], path: string[]): Folder => ({
  name: path[path.length - 1],
  path,
  chapters: chaptersIn(chapters, path),
});

/** Kurzinfo, z. B. ["10 Karten", "5 Quizfragen"] */
export function countContent({ chapters }: Folder): string[] {
  const count = (key: "cards" | "quiz") => chapters.reduce((sum, c) => sum + c[key].length, 0);
  return [
    tPlural(count("cards"), "unit.card.one", "unit.card.many"),
    tPlural(count("quiz"), "unit.quiz.one", "unit.quiz.many"),
  ];
}

/** In der App erstellte Karten und Fragen erkennt man an ihrer id, damit das Format gleich bleibt. */
export const OWN_ID_PREFIX = "eigen-";
/** Mitgelieferte Beispielthemen erkennt man an ihren ids (`beispiel-*`), ohne das Dateiformat zu ändern. */
export const EXAMPLE_ID_PREFIX = "beispiel-";

/**
 * Herkunft eines Themas. Sobald etwas Importiertes dabei ist, gilt es als importiert.
 * `lessonIds`: alle `id`s der mitgelieferten Lerninhalte
 */
export function topicOrigin(
  { chapters }: Folder,
  lessonIds: ReadonlySet<string>,
): "Selbst erstellt" | "Vorinstalliert" | "Importiert" {
  const ids = chapters.flatMap(allIds);
  // Selbst ergänzte Karten ändern nichts daran, woher der Rest kommt.
  const others = ids.filter((id) => !id.startsWith(OWN_ID_PREFIX));
  if (others.length === 0) return "Selbst erstellt";
  return others.every((id) => lessonIds.has(id)) ? "Vorinstalliert" : "Importiert";
}

/** true, wenn der Ordner zu den mitgelieferten Beispielthemen gehört. */
export function isExampleFolder(folder: Folder, lessonIds: ReadonlySet<string>): boolean {
  const ids = folder.chapters.flatMap(allIds);
  return ids.some((id) => id.startsWith(EXAMPLE_ID_PREFIX) && lessonIds.has(id));
}

/** Die Ordner direkt unterhalb eines Pfads (inkl. Ordner, die nur noch Material enthalten). */
export function foldersIn(
  chapters: Chapter[],
  path: string[],
  materials: readonly MaterialItem[] = [],
): Folder[] {
  const folders = new Map<string, Folder>();
  const add = (name: string): Folder => {
    const existing = [...folders.values()].find((folder) => sameName(folder.name, name));
    if (existing) return existing;
    const created: Folder = { name, path: [...path, name], chapters: [] };
    folders.set(name, created);
    return created;
  };
  for (const chapter of chaptersIn(chapters, path)) {
    const name = titles(chapter)[path.length];
    add(name).chapters.push(chapter);
  }
  for (const item of materials) {
    if (item.path.length > path.length && path.every((part, i) => sameName(item.path[i], part))) {
      add(item.path[path.length]);
    }
  }
  return [...folders.values()].sort((a, b) => compare(a.name, b.name));
}
