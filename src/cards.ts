// Lernkarten: Wiederholungsplan mit FSRS und Ablauf einer Runde (inkl. B1: Nochmal nach 3–5 Karten)
import { DefaultScheduler, Rating } from "ts-fsrs";
import type { Card } from "./format.ts";
import type { CardProgress, Direction, Schedule } from "./progress.ts";
import { dayKey } from "./stats.ts";

export type ReviewGrade = "again" | "hard" | "good" | "easy";

type FsrsGrade = typeof Rating.Again | typeof Rating.Hard | typeof Rating.Good | typeof Rating.Easy;

const GRADE_MAP: Record<ReviewGrade, FsrsGrade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

// Ohne Kurzzeitschritte plant FSRS-6 in ganzen Tagen. Nicht gewusste Karten
// wiederholt stattdessen die Runde selbst nach 3–5 anderen Karten.
const scheduler = await DefaultScheduler({ version: "FSRS-6", enableShortTerm: false });

/** Berechnet den neuen Plan einer Karte nach der Bewertung (2-stufig boolean oder 4-stufig ReviewGrade). */
export function review(
  previous: Schedule | undefined,
  grade: boolean | ReviewGrade,
  now: Date,
): Schedule {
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

/** Prüft, ob diese Karte heute (Ortszeit) schon einmal für FSRS bewertet wurde. */
export function alreadyReviewedToday(schedule: Schedule | undefined, now: Date): boolean {
  if (!schedule?.lastReviewAt) return false;
  const reviewed = new Date(schedule.lastReviewAt);
  if (Number.isNaN(reviewed.getTime())) return false;
  return dayKey(reviewed) === dayKey(now);
}

/** Heute fällige Karten: zuerst vorgemerkte (z. B. aus Ranked), dann Wiederholungen, dann neue. */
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
