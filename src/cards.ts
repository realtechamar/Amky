// Lernkarten: Wiederholungsplan mit FSRS-6 (konfigurierbare Ziel-Behaltensquote),
// Active-Recall-Antwortvergleich und Rundenablauf (inkl. B1: Nochmal nach 3–5 Karten).
import { DefaultScheduler, Rating } from "ts-fsrs";
import type { Card } from "./format.ts";
import type { CardProgress, Direction, Schedule } from "./progress.ts";
import { dayKey } from "./stats.ts";

export type ReviewGrade = "again" | "hard" | "good" | "easy";

export const RETENTION_LEVELS = [0.8, 0.85, 0.9, 0.92] as const;
export type TargetRetention = (typeof RETENTION_LEVELS)[number];

type FsrsGrade = typeof Rating.Again | typeof Rating.Hard | typeof Rating.Good | typeof Rating.Easy;

const GRADE_MAP: Record<ReviewGrade, FsrsGrade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

// Ohne Kurzzeitschritte plant FSRS-6 in ganzen Tagen. Nicht gewusste Karten
// wiederholt stattdessen die Runde selbst nach 3–5 anderen Karten.
// Für jede empfohlene Ziel-Behaltensquote (80–92 %) halten wir einen Scheduler bereit.
const schedulers = new Map(
  await Promise.all(
    RETENTION_LEVELS.map(async (desiredRetention) => [
      desiredRetention,
      await DefaultScheduler({ version: "FSRS-6", enableShortTerm: false, desiredRetention }),
    ] as const),
  ),
);

function schedulerFor(retention: TargetRetention) {
  return schedulers.get(retention) ?? schedulers.get(0.9)!;
}

/** Berechnet den neuen Plan einer Karte nach der Bewertung (2-stufig boolean oder 4-stufig ReviewGrade). */
export function review(
  previous: Schedule | undefined,
  grade: boolean | ReviewGrade,
  now: Date,
  desiredRetention: TargetRetention = 0.9,
): Schedule {
  const scheduler = schedulerFor(desiredRetention);
  const card = previous
    ? ({
        ...previous,
        dueAt: new Date(previous.dueAt),
        lastReviewAt: new Date(previous.lastReviewAt),
      } as unknown as ReturnType<typeof scheduler.newCard>)
    : scheduler.newCard({ now });
  const fsrsGrade = typeof grade === "boolean"
    ? (grade ? Rating.Good : Rating.Again)
    : GRADE_MAP[grade];
  const result = scheduler.review({ card, grade: fsrsGrade, now });
  // Über JSON, damit der Plan im Speicher genauso aussieht wie in der Datei.
  return JSON.parse(JSON.stringify(result.card));
}

export type RecallMatchStatus = "empty" | "exact" | "close" | "different";

export interface RecallComparison {
  status: RecallMatchStatus;
  normalizedExpected: string;
  normalizedGiven: string;
}

function normalizeRecallText(raw: string): string {
  return raw
    .replaceAll("```", " ")
    .replaceAll("`", "")
    .replace(/\*\*|__/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("de");
}

function stripPunctuation(text: string): string {
  return text.replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}

/**
 * Vergleicht eine im Active-Recall-Schreibmodus eingetippte Antwort mit der Karten-Rückseite.
 * Dient als sofortiges korrigierendes Feedback vor der eigenen Bewertung.
 */
export function compareTypedRecall(expected: string, given: string): RecallComparison {
  const normalizedExpected = normalizeRecallText(expected);
  const normalizedGiven = normalizeRecallText(given);
  if (!normalizedGiven) {
    return { status: "empty", normalizedExpected, normalizedGiven };
  }
  if (normalizedGiven === normalizedExpected) {
    return { status: "exact", normalizedExpected, normalizedGiven };
  }
  const cleanExpected = stripPunctuation(normalizedExpected);
  const cleanGiven = stripPunctuation(normalizedGiven);
  if (cleanGiven && cleanGiven === cleanExpected) {
    return { status: "close", normalizedExpected, normalizedGiven };
  }
  const expTokens = cleanExpected.split(" ").filter((t) => t.length > 1);
  const givenTokens = new Set(cleanGiven.split(" ").filter((t) => t.length > 1));
  if (expTokens.length > 0) {
    const matched = expTokens.filter((token) => givenTokens.has(token)).length;
    if (matched / expTokens.length >= 0.75) {
      return { status: "close", normalizedExpected, normalizedGiven };
    }
  }
  return { status: "different", normalizedExpected, normalizedGiven };
}

/** Prüft, ob diese Karte heute (Ortszeit) schon einmal für FSRS bewertet wurde. */
export function alreadyReviewedToday(schedule: Schedule | undefined, now: Date): boolean {
  if (!schedule?.lastReviewAt) return false;
  const reviewed = new Date(schedule.lastReviewAt);
  if (Number.isNaN(reviewed.getTime())) return false;
  return dayKey(reviewed) === dayKey(now);
}

/** Heute fällige Karten: zuerst vorgemerkte (z. B. aus Ranked/Prüfung), dann Wiederholungen, dann neue. */
export function dueCards(
  cards: Card[],
  progress: CardProgress,
  direction: Direction,
  now: Date,
  flagged: ReadonlySet<string> = new Set(),
): Card[] {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const schedule = (card: Card) => progress[card.id]?.[direction];
  const marked = cards.filter((card) => flagged.has(card.id));
  const rest = cards.filter((card) => !flagged.has(card.id));
  return [
    ...marked,
    ...rest.filter((card) => {
      const planned = schedule(card);
      return planned && Date.parse(planned.dueAt) < tomorrow;
    }),
    ...rest.filter((card) => !schedule(card)),
  ];
}

/**
 * Eine Runde (B1).
 * Nicht gewusste Karten kommen nach 3–5 anderen Karten erneut, bis sie gewusst sind.
 * Für FSRS zählt nur die erste Bewertung pro Karte (und Tag).
 */
export class CardRound {
  readonly total: number;
  knownAtOnce = 0;
  private readonly queue: Card[];
  private readonly repeated = new Set<string>();
  private readonly done = new Set<string>();
  private reinsertCount = 0;

  constructor(cards: Card[]) {
    this.queue = [...cards];
    this.total = cards.length;
  }

  get current(): Card | undefined {
    return this.queue[0];
  }

  get remaining(): number {
    return this.queue.length;
  }

  /** Anzahl endgültig abgeschlossener Karten in dieser Runde. */
  get completed(): number {
    return this.done.size;
  }

  /** Gibt die Karte zurück, wenn die Bewertung für FSRS zählt: nur die erste pro Runde. */
  answer(known: boolean): Card | null {
    const card = this.queue.shift();
    if (!card) return null;
    const first = !this.repeated.has(card.id);
    if (known) {
      if (first) this.knownAtOnce++;
      this.done.add(card.id);
    } else {
      this.repeated.add(card.id);
      const gap = 3 + (this.reinsertCount % 3); // 3, 4 oder 5 andere Karten dazwischen
      this.reinsertCount++;
      const insertAt = Math.min(this.queue.length, gap);
      this.queue.splice(insertAt, 0, card);
    }
    return first ? card : null;
  }
}
