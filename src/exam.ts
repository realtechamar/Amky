// Prüfungsmodus (Klausur-Simulation): realistischer Test ohne sofortige Hinweise,
// kombiniert Quizfragen und Karten-Aufgaben, wertet am Ende vollständig aus und merkt
// falsche Karten automatisch für Spaced Repetition (FSRS) vor.
import { compareTypedRecall } from "./cards.ts";
import type { Card, QuizQuestion } from "./format.ts";
import type { Folder } from "./library.ts";
import { isCorrect, type Answer as QuizAnswer } from "./quiz.ts";

export interface ExamQuizItem {
  kind: "quiz";
  question: QuizQuestion;
  sourceChapter: string;
}

export interface ExamCardChoiceItem {
  kind: "card-choice";
  cardId: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  expected: string;
  sourceChapter: string;
}

export interface ExamCardTypingItem {
  kind: "card-typing";
  cardId: string;
  prompt: string;
  expected: string;
  sourceChapter: string;
}

export type ExamItem = ExamQuizItem | ExamCardChoiceItem | ExamCardTypingItem;

/** Antwort auf eine Prüfungsfrage: Quiz-Antwort, Options-Index (card-choice) oder Text (card-typing). */
export type ExamAnswer = QuizAnswer | number;

export interface ExamItemResult {
  item: ExamItem;
  answer: ExamAnswer;
  correct: boolean;
}

export type ExamVerdict =
  | "Prüfungsreif"
  | "Gut vorbereitet"
  | "Knapp bestanden"
  | "Mehr Übung nötig";

export interface ExamReport {
  total: number;
  correct: number;
  percent: number;
  passed: boolean;
  verdict: ExamVerdict;
  wrongCardIds: string[];
  results: ExamItemResult[];
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Stellt eine ausgewogene Prüfung aus allen Quizfragen und Lernkarten eines Ordners zusammen.
 * Quizfragen haben Vorrang; Karten werden bei >= 4 unterschiedlichen Antworten zu Multiple Choice,
 * sonst zu Active-Recall-Tippaufgaben.
 */
export function buildExamItems(
  folder: Folder,
  limit = 15,
  rng: () => number = Math.random,
): ExamItem[] {
  const quizEntries: ExamQuizItem[] = folder.chapters.flatMap((chapter) =>
    chapter.quiz.map((question) => ({
      kind: "quiz" as const,
      question,
      sourceChapter: chapter.chapter,
    })),
  );

  const cardEntries: { card: Card; chapter: string }[] = folder.chapters.flatMap((chapter) =>
    chapter.cards.map((card) => ({ card, chapter: chapter.chapter })),
  );

  const distinctBacks = [...new Set(cardEntries.map((entry) => entry.card.back.trim()).filter(Boolean))];
  const canUseChoice = distinctBacks.length >= 4;

  const cardItems: ExamItem[] = cardEntries.map(({ card, chapter }) => {
    if (canUseChoice) {
      const target = card.back.trim();
      const distractorPool = shuffle(
        distinctBacks.filter((back) => back !== target),
        rng,
      ).slice(0, 3);
      const options = shuffle([target, ...distractorPool], rng);
      return {
        kind: "card-choice" as const,
        cardId: card.id,
        prompt: card.front,
        options,
        correctIndex: options.indexOf(target),
        expected: target,
        sourceChapter: chapter,
      };
    }
    return {
      kind: "card-typing" as const,
      cardId: card.id,
      prompt: card.front,
      expected: card.back,
      sourceChapter: chapter,
    };
  });

  const shuffledQuiz = shuffle(quizEntries, rng);
  const shuffledCards = shuffle(cardItems, rng);
  const combined = [...shuffledQuiz, ...shuffledCards].slice(0, Math.max(0, limit));
  return shuffle(combined, rng);
}

export function isExamItemCorrect(item: ExamItem, answer: ExamAnswer): boolean {
  if (answer === null || answer === undefined) return false;
  if (item.kind === "quiz") {
    if (typeof answer === "number") return false;
    return isCorrect(item.question, answer);
  }
  if (item.kind === "card-choice") {
    return typeof answer === "number" && answer === item.correctIndex;
  }
  if (typeof answer !== "string") return false;
  const cmp = compareTypedRecall(item.expected, answer);
  return cmp.status === "exact" || cmp.status === "close";
}

export function gradeExam(items: readonly ExamItem[], answers: readonly ExamAnswer[]): ExamReport {
  const results: ExamItemResult[] = items.map((item, i) => {
    const answer = i < answers.length ? answers[i] : null;
    return {
      item,
      answer,
      correct: isExamItemCorrect(item, answer),
    };
  });

  const total = results.length;
  const correct = results.filter((r) => r.correct).length;
  const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
  const passed = percent >= 60;
  const verdict: ExamVerdict =
    percent >= 85
      ? "Prüfungsreif"
      : percent >= 70
        ? "Gut vorbereitet"
        : percent >= 60
          ? "Knapp bestanden"
          : "Mehr Übung nötig";

  const wrongCardIds = [
    ...new Set(
      results
        .filter((r) => !r.correct && r.item.kind !== "quiz")
        .map((r) => (r.item as ExamCardChoiceItem | ExamCardTypingItem).cardId),
    ),
  ];

  return { total, correct, percent, passed, verdict, wrongCardIds, results };
}

/** Realistisches Standard-Zeitlimit (ca. 45 s pro Aufgabe, mind. 3 Minuten). */
export function defaultExamMinutes(itemCount: number): number {
  return Math.max(3, Math.ceil((Math.max(1, itemCount) * 45) / 60));
}
