// Lernkarten: Wiederholungsplan mit FSRS und Ablauf einer Runde
import { DefaultScheduler, Rating } from "ts-fsrs";
import type { Card } from "./format.ts";
import type { CardProgress, Direction, Schedule } from "./progress.ts";

// Ohne Kurzzeitschritte plant FSRS-6 in ganzen Tagen. Nicht gewusste Karten
// wiederholt stattdessen die Runde selbst.
const scheduler = await DefaultScheduler({ version: "FSRS-6", enableShortTerm: false });

/** Berechnet den neuen Plan einer Karte nach der Bewertung. */
export function review(previous: Schedule | undefined, known: boolean, now: Date): Schedule {
  const card = previous
    ? ({
        ...previous,
        dueAt: new Date(previous.dueAt),
        lastReviewAt: new Date(previous.lastReviewAt),
      } as unknown as ReturnType<typeof scheduler.newCard>)
    : scheduler.newCard({ now });
  const result = scheduler.review({ card, grade: known ? Rating.Good : Rating.Again, now });
  // Über JSON, damit der Plan im Speicher genauso aussieht wie in der Datei.
  return JSON.parse(JSON.stringify(result.card));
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

/** Eine Runde. Nicht gewusste Karten kommen am Ende erneut, bis sie gewusst sind. */
export class CardRound {
  readonly total: number;
  knownAtOnce = 0;
  private readonly queue: Card[];
  private readonly repeated = new Set<string>();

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

  /** Gibt die Karte zurück, wenn die Bewertung für FSRS zählt: nur die erste pro Runde. */
  answer(known: boolean): Card | null {
    const card = this.queue.shift();
    if (!card) return null;
    const first = !this.repeated.has(card.id);
    if (known && first) this.knownAtOnce++;
    if (!known) {
      this.repeated.add(card.id);
      this.queue.push(card);
    }
    return first ? card : null;
  }
}
