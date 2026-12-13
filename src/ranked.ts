// Ranked-Modus: Zeitdruck, Punkte mit Tempo- und Serien-Bonus, Ränge und vorgemerkte Karten
import type { Card, QuizQuestion } from "./format.ts";
import { isCorrect, type Answer } from "./quiz.ts";

export const DEFAULT_TIME_LIMIT = 10;
export const TIME_LIMIT_OPTIONS = [5, 10, 15, 20, 30] as const;

export type RankId = "none" | "bronze" | "silver" | "gold" | "diamond";

export interface RankInfo {
  id: RankId;
  label: string;
  minPercent: number;
  nextLabel: string | null;
  nextMinPercent: number | null;
}

export const RANKS: readonly RankInfo[] = [
  { id: "diamond", label: "Diamant", minPercent: 90, nextLabel: null, nextMinPercent: null },
  { id: "gold", label: "Gold", minPercent: 75, nextLabel: "Diamant", nextMinPercent: 90 },
  { id: "silver", label: "Silber", minPercent: 50, nextLabel: "Gold", nextMinPercent: 75 },
  { id: "bronze", label: "Bronze", minPercent: 25, nextLabel: "Silber", nextMinPercent: 50 },
  { id: "none", label: "Kein Rang", minPercent: 0, nextLabel: "Bronze", nextMinPercent: 25 },
];

export type RankedSource = "cards" | "quiz";

export type RankedQuestion =
  | {
      kind: "card-choice";
      cardId: string;
      prompt: string;
      options: string[];
      correctIndex: number;
    }
  | {
      kind: "card-flip";
      cardId: string;
      prompt: string;
      answer: string;
    }
  | {
      kind: "quiz";
      question: QuizQuestion;
    };

export interface ScoreBreakdown {
  base: number;
  speedBonus: number;
  streakBonus: number;
  total: number;
}

export interface RankedRecord {
  bestScore: number;
  bestPercent: number;
  bestStreak: number;
  bestRank: RankId;
  runs: number;
  lastPlayedAt: string;
}

export interface RankedState {
  records: Record<string, RankedRecord>;
  /** Karten-IDs, die im Ranked-Modus falsch waren oder abliefen (für normales Lernen vorgemerkt) */
  flaggedCards: string[];
}

export const BASE_POINTS = 100;
export const MAX_SPEED_BONUS = 100;
export const STREAK_STEP_BONUS = 25;
export const MAX_STREAK_BONUS = 150;

export const emptyRankedState = (): RankedState => ({ records: {}, flaggedCards: [] });

/** Berechnet Punkte für eine einzelne Antwort inkl. Tempo- und Serien-Bonus. */
export function scoreAnswer(
  correct: boolean,
  remainingMs: number,
  limitMs: number,
  nextStreak: number,
): ScoreBreakdown {
  if (!correct || limitMs <= 0) {
    return { base: 0, speedBonus: 0, streakBonus: 0, total: 0 };
  }
  const ratio = Math.min(Math.max(remainingMs / limitMs, 0), 1);
  const speedBonus = Math.round(ratio * MAX_SPEED_BONUS);
  const streakBonus =
    nextStreak >= 2 ? Math.min((nextStreak - 1) * STREAK_STEP_BONUS, MAX_STREAK_BONUS) : 0;
  return {
    base: BASE_POINTS,
    speedBonus,
    streakBonus,
    total: BASE_POINTS + speedBonus + streakBonus,
  };
}

/** Maximal erreichbare Punktzahl für eine Runde mit `count` Fragen (100 % richtig, volles Tempo, volle Serie). */
export function maxScoreFor(count: number): number {
  let total = 0;
  for (let i = 1; i <= count; i++) {
    total += scoreAnswer(true, 1000, 1000, i).total;
  }
  return total;
}

/** Ermittelt den Rang aus erreichter Punktzahl im Verhältnis zur maximal möglichen Punktzahl. */
export function rankFor(score: number, maxScore: number): RankInfo {
  if (score <= 0 || maxScore <= 0) return RANKS[RANKS.length - 1];
  const percent = (score / maxScore) * 100;
  return RANKS.find((rank) => percent >= rank.minPercent) ?? RANKS[RANKS.length - 1];
}

export function rankById(id: RankId): RankInfo {
  return RANKS.find((rank) => rank.id === id) ?? RANKS[RANKS.length - 1];
}

/** Fisher-Yates-Mischen ohne Seiteneffekte auf das Eingabe-Array. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/**
 * Erzeugt Ranked-Fragen aus Lernkarten.
 * Gibt es mindestens 2 verschiedene Rückseiten, entsteht eine schnelle Auswahl (bis zu 4 Optionen).
 * Sonst wird die Karte zum schnellen Aufdecken und Bewerten unter Zeitdruck gezeigt.
 */
export function buildCardQuestions(
  cards: readonly Card[],
  random: () => number = Math.random,
): RankedQuestion[] {
  const uniqueBacks = [...new Set(cards.map((card) => card.back))];
  return shuffle(cards, random).map((card) => {
    const distractors = uniqueBacks.filter((back) => back !== card.back);
    if (distractors.length === 0) {
      return { kind: "card-flip", cardId: card.id, prompt: card.front, answer: card.back };
    }
    const chosen = shuffle(distractors, random).slice(0, 3);
    const options = shuffle([card.back, ...chosen], random);
    return {
      kind: "card-choice",
      cardId: card.id,
      prompt: card.front,
      options,
      correctIndex: options.indexOf(card.back),
    };
  });
}

/** Erzeugt gemischte Ranked-Fragen aus bestehenden Quizfragen. */
export function buildQuizQuestions(
  quiz: readonly QuizQuestion[],
  random: () => number = Math.random,
): RankedQuestion[] {
  return shuffle(quiz, random).map((question) => ({ kind: "quiz", question }));
}

export function checkQuizRankedAnswer(question: QuizQuestion, answer: Answer): boolean {
  return isCorrect(question, answer);
}

const VALID_RANKS = new Set<string>(RANKS.map((rank) => rank.id));

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Liest lokal gespeicherte Bestwerte und vorgemerkte Karten robust ein. */
export function parseRankedState(json: string | null): RankedState {
  if (!json) return emptyRankedState();
  try {
    const data: unknown = JSON.parse(json);
    if (!isObject(data)) return emptyRankedState();
    const records: Record<string, RankedRecord> = {};
    if (isObject(data.records)) {
      for (const [key, entry] of Object.entries(data.records)) {
        if (
          isObject(entry) &&
          typeof entry.bestScore === "number" &&
          Number.isFinite(entry.bestScore) &&
          typeof entry.bestPercent === "number" &&
          Number.isFinite(entry.bestPercent) &&
          typeof entry.bestStreak === "number" &&
          Number.isFinite(entry.bestStreak) &&
          typeof entry.bestRank === "string" &&
          VALID_RANKS.has(entry.bestRank) &&
          typeof entry.runs === "number" &&
          Number.isFinite(entry.runs) &&
          typeof entry.lastPlayedAt === "string"
        ) {
          records[key] = {
            bestScore: entry.bestScore,
            bestPercent: entry.bestPercent,
            bestStreak: entry.bestStreak,
            bestRank: entry.bestRank as RankId,
            runs: entry.runs,
            lastPlayedAt: entry.lastPlayedAt,
          };
        }
      }
    }
    const flaggedCards = Array.isArray(data.flaggedCards)
      ? [...new Set(data.flaggedCards.filter((id): id is string => typeof id === "string" && id.length > 0))]
      : [];
    return { records, flaggedCards };
  } catch {
    return emptyRankedState();
  }
}

/** Aktualisiert Bestwert, Rang und vorgemerkte Karten nach einer Ranked-Runde. */
export function recordRankedRun(
  state: RankedState,
  scopeKey: string,
  score: number,
  maxScore: number,
  bestStreak: number,
  wrongCardIds: readonly string[],
  nowIso: string,
): { state: RankedState; isNewBest: boolean; previousBest: number; rank: RankInfo } {
  const rank = rankFor(score, maxScore);
  const percent = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
  const previous = state.records[scopeKey];
  const previousBest = previous?.bestScore ?? 0;
  const isNewBest = score > previousBest;

  const bestRank =
    previous && rankById(previous.bestRank).minPercent > rank.minPercent ? previous.bestRank : rank.id;

  const nextRecord: RankedRecord = {
    bestScore: Math.max(previousBest, score),
    bestPercent: Math.max(previous?.bestPercent ?? 0, percent),
    bestStreak: Math.max(previous?.bestStreak ?? 0, bestStreak),
    bestRank,
    runs: (previous?.runs ?? 0) + 1,
    lastPlayedAt: nowIso,
  };

  const flagged = new Set(state.flaggedCards);
  for (const id of wrongCardIds) flagged.add(id);

  return {
    state: {
      records: { ...state.records, [scopeKey]: nextRecord },
      flaggedCards: [...flagged],
    },
    isNewBest,
    previousBest,
    rank,
  };
}

/** Entfernt einzelne oder alle vorgemerkten Karten. */
export function clearFlaggedCards(state: RankedState, cardIds?: readonly string[]): RankedState {
  if (!cardIds) return { ...state, flaggedCards: [] };
  const remove = new Set(cardIds);
  return {
    ...state,
    flaggedCards: state.flaggedCards.filter((id) => !remove.has(id)),
  };
}
