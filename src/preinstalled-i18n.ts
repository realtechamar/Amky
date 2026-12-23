// Nicht-destruktive Übersetzung für vorinstallierte Themen (DE ↔ EN).
// IDs und gespeicherte Dateien bleiben unverändert; vom Nutzer geänderte Texte
// werden niemals überschrieben.
import { parseChapter, type Card, type Chapter, type QuizQuestion } from "./format.ts";
import type { Lang } from "./i18n.ts";
import { placePreinstalledChapter, PREINSTALLED_FOLDER } from "./lesson-prepare.ts";

export const PREINSTALLED_FOLDER_EN = "Preinstalled";

interface PairEntry {
  de: Chapter;
  en: Chapter;
  deCards: Map<string, Card>;
  enCards: Map<string, Card>;
  deQuiz: Map<string, QuizQuestion>;
  enQuiz: Map<string, QuizQuestion>;
}

export interface PreinstalledLocalizer {
  localizeChapter(chapter: Chapter, lang: Lang): Chapter;
  localizeChapters(chapters: Chapter[], lang: Lang): Chapter[];
}

function sameStringArray(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((item, idx) => item === b[idx]);
}

function sameNumberArray(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((item, idx) => item === b[idx]);
}

function sameQuiz(a: QuizQuestion, b: QuizQuestion): boolean {
  if (a.type !== b.type || a.question !== b.question) return false;
  if (a.type === "typing" && b.type === "typing") return a.answer === b.answer;
  if (a.type === "choice" && b.type === "choice") {
    return sameStringArray(a.options, b.options) && sameNumberArray(a.correct, b.correct);
  }
  return false;
}

function chapterSignature(ch: Chapter): string {
  return [...ch.cards.map((c) => c.id), ...ch.quiz.map((q) => q.id)].sort().join("|");
}

function buildPairMap(deFiles: Record<string, string>, enFiles: Record<string, string>): Map<string, PairEntry> {
  const deById = new Map<string, Chapter>();
  const enById = new Map<string, Chapter>();

  for (const raw of Object.values(deFiles)) {
    const parsed = parseChapter(raw);
    if (!parsed.ok) continue;
    const placed = placePreinstalledChapter(parsed.chapter);
    deById.set(chapterSignature(placed), placed);
  }
  for (const raw of Object.values(enFiles)) {
    const parsed = parseChapter(raw);
    if (!parsed.ok) continue;
    const placed = placePreinstalledChapter(parsed.chapter);
    enById.set(chapterSignature(placed), placed);
  }

  const cardToEntry = new Map<string, PairEntry>();
  for (const [sig, de] of deById.entries()) {
    const en = enById.get(sig);
    if (!en) continue;
    const entry: PairEntry = {
      de,
      en,
      deCards: new Map(de.cards.map((c) => [c.id, c])),
      enCards: new Map(en.cards.map((c) => [c.id, c])),
      deQuiz: new Map(de.quiz.map((q) => [q.id, q])),
      enQuiz: new Map(en.quiz.map((q) => [q.id, q])),
    };
    for (const card of de.cards) cardToEntry.set(card.id, entry);
    for (const q of de.quiz) cardToEntry.set(q.id, entry);
  }
  return cardToEntry;
}

/** Erzeugt einen reinen, speicherlosen Lokalisierer für vorinstallierte Themen. */
export function createPreinstalledLocalizer(
  deFiles: Record<string, string>,
  enFiles: Record<string, string>,
): PreinstalledLocalizer {
  const byItemId = buildPairMap(deFiles, enFiles);

  function findEntry(chapter: Chapter): PairEntry | undefined {
    for (const card of chapter.cards) {
      const hit = byItemId.get(card.id);
      if (hit) return hit;
    }
    for (const q of chapter.quiz) {
      const hit = byItemId.get(q.id);
      if (hit) return hit;
    }
    return undefined;
  }

  function localizeChapter(chapter: Chapter, lang: Lang): Chapter {
    const entry = findEntry(chapter);
    if (!entry) return chapter;

    const target = lang === "en" ? entry.en : entry.de;
    const other = lang === "en" ? entry.de : entry.en;
    const sourceCards = lang === "en" ? entry.deCards : entry.enCards;
    const targetCards = lang === "en" ? entry.enCards : entry.deCards;
    const sourceQuiz = lang === "en" ? entry.deQuiz : entry.enQuiz;
    const targetQuiz = lang === "en" ? entry.enQuiz : entry.deQuiz;

    let changed = false;

    const targetTopic = lang === "en" ? PREINSTALLED_FOLDER_EN : PREINSTALLED_FOLDER;
    const otherTopic = lang === "en" ? PREINSTALLED_FOLDER : PREINSTALLED_FOLDER_EN;
    const topic = chapter.topic === otherTopic ? ((changed = true), targetTopic) : chapter.topic;

    const subtopic = chapter.subtopic === other.subtopic ? ((changed = true), target.subtopic) : chapter.subtopic;
    const chapterName = chapter.chapter === other.chapter ? ((changed = true), target.chapter) : chapter.chapter;

    const cards = chapter.cards.map((card) => {
      const src = sourceCards.get(card.id);
      const dst = targetCards.get(card.id);
      if (!src || !dst) return card;
      if (card.front === src.front && card.back === src.back) {
        changed = true;
        return { ...card, front: dst.front, back: dst.back };
      }
      return card;
    });

    const quiz = chapter.quiz.map((q) => {
      const src = sourceQuiz.get(q.id);
      const dst = targetQuiz.get(q.id);
      if (!src || !dst) return q;
      if (sameQuiz(q, src)) {
        changed = true;
        return { ...dst };
      }
      return q;
    });

    let typing = chapter.typing;
    if (typing && other.typing && target.typing && sameStringArray(typing, other.typing)) {
      changed = true;
      typing = [...target.typing];
    }

    let script = chapter.script;
    if (script && other.script && target.script && script === other.script) {
      changed = true;
      script = target.script;
    }

    if (!changed) return chapter;
    return {
      ...chapter,
      topic,
      subtopic,
      chapter: chapterName,
      cards,
      quiz,
      ...(typing !== undefined ? { typing } : {}),
      ...(script !== undefined ? { script } : {}),
    };
  }

  return {
    localizeChapter,
    localizeChapters: (chapters, lang) => chapters.map((ch) => localizeChapter(ch, lang)),
  };
}
