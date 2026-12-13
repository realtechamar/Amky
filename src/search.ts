// Globale Suche über Themen, Unterthemen, Kapitel, Karten und Material.
import type { Card, Chapter } from "./format.ts";
import { foldersIn, type Folder, type Library } from "./library.ts";
import type { MaterialItem } from "./material.ts";

export interface CardHit {
  chapter: Chapter;
  card: Card;
  path: [string, string, string];
}

export interface SearchResults {
  folders: Folder[];
  cards: CardHit[];
  materials: MaterialItem[];
}

const MAX_CARD_HITS = 40;

/** Durchsucht Ordner (alle 3 Ebenen), Karten (Vorder-/Rückseite) und Material. */
export function searchLibrary(library: Library, rawQuery: string): SearchResults {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return { folders: [], cards: [], materials: [] };

  const folders: Folder[] = [];
  const topics = foldersIn(library.chapters, [], library.materials);
  for (const topic of topics) {
    if (topic.name.toLowerCase().includes(query)) folders.push(topic);
    const subtopics = foldersIn(topic.chapters, topic.path, library.materials);
    for (const subtopic of subtopics) {
      if (subtopic.name.toLowerCase().includes(query)) folders.push(subtopic);
      const chapters = foldersIn(subtopic.chapters, subtopic.path, library.materials);
      for (const chapter of chapters) {
        if (chapter.name.toLowerCase().includes(query)) folders.push(chapter);
      }
    }
  }

  const cards: CardHit[] = [];
  for (const chapter of library.chapters) {
    for (const card of chapter.cards) {
      if (cards.length >= MAX_CARD_HITS) break;
      if (
        card.front.toLowerCase().includes(query) ||
        card.back.toLowerCase().includes(query)
      ) {
        cards.push({
          chapter,
          card,
          path: [chapter.topic, chapter.subtopic, chapter.chapter],
        });
      }
    }
    if (cards.length >= MAX_CARD_HITS) break;
  }

  const materials = library.materials.filter((item) => {
    const hay = [
      item.title,
      ...item.path,
      item.url ?? "",
      item.text ?? "",
      item.fileName ?? "",
    ].join(" ").toLowerCase();
    return hay.includes(query);
  });

  return { folders, cards, materials };
}
