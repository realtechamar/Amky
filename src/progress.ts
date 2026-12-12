// Lernfortschritt: Jedes Gerät schreibt nur seine eigene Datei, gelesen werden alle.

/** Welche Seite zuerst gezeigt wird. Jede Richtung hat ihren eigenen Wiederholungsplan. */
export type Direction = "front" | "back";

/** FSRS-Zustand, so wie ts-fsrs ihn liefert, Zeiten als ISO-Text */
export interface Schedule {
  dueAt: string;
  lastReviewAt: string;
  [field: string]: unknown;
}

export type CardProgress = Record<string, Partial<Record<Direction, Schedule>>>;

const FORMAT = "amky-fortschritt-v1";
const DIRECTIONS: Direction[] = ["front", "back"];

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isTime = (value: unknown) => typeof value === "string" && !Number.isNaN(Date.parse(value));

/** null, wenn die Datei beschädigt ist oder ein fremdes Format hat */
export function parseProgress(json: string): CardProgress | null {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isObject(data) || data.format !== FORMAT || !isObject(data.cards)) return null;
  const valid = Object.values(data.cards).every(
    (entry) =>
      isObject(entry) &&
      Object.values(entry).every((s) => isObject(s) && isTime(s.dueAt) && isTime(s.lastReviewAt)),
  );
  return valid ? (data.cards as CardProgress) : null;
}

export const formatProgress = (cards: CardProgress) =>
  JSON.stringify({ format: FORMAT, cards }, null, 1);

/** Pro Karte und Richtung gilt die letzte Bewertung, egal von welchem Gerät. */
export function mergeProgress(all: CardProgress[]): CardProgress {
  const merged: CardProgress = {};
  for (const cards of all) {
    for (const [id, entry] of Object.entries(cards)) {
      for (const direction of DIRECTIONS) {
        const schedule = entry[direction];
        const known = merged[id]?.[direction];
        if (schedule && (!known || Date.parse(schedule.lastReviewAt) > Date.parse(known.lastReviewAt))) {
          setSchedule(merged, id, direction, schedule);
        }
      }
    }
  }
  return merged;
}

export function setSchedule(
  cards: CardProgress,
  id: string,
  direction: Direction,
  schedule: Schedule,
): void {
  cards[id] = { ...cards[id], [direction]: schedule };
}
