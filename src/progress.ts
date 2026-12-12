// Lernfortschritt: Jedes Gerät schreibt nur seine eigene Datei, gelesen werden alle.
import { dayKey } from "./stats.ts";

/** Welche Seite zuerst gezeigt wird. Jede Richtung hat ihren eigenen Wiederholungsplan. */
export type Direction = "front" | "back";

/** FSRS-Zustand, so wie ts-fsrs ihn liefert, Zeiten als ISO-Text */
export interface Schedule {
  dueAt: string;
  lastReviewAt: string;
  [field: string]: unknown;
}

/** Ergebnis einer Lernmethode an einem Tag */
export interface Activity {
  correct: number;
  total: number;
  seconds: number;
}

export type Method = "cards" | "quiz" | "audio";

export type Day = Partial<Record<Method, Activity>>;

/** Schlüssel: Datum nach Ortszeit, z. B. „2026-12-12“ */
export type Days = Record<string, Day>;

/**
 * Zeitpunkte des Zurücksetzens. Ältere Stände zählen nicht mehr, auch die aus den Dateien
 * anderer Geräte, die dieses Gerät nicht ändern darf.
 */
export interface Resets {
  /** Alles zurückgesetzt: Karten und Statistik */
  all?: string;
  /** Einzelne Karten, Schlüssel ist die id */
  cards: Record<string, string>;
}

export interface Progress {
  cards: CardProgress;
  days: Days;
  resets: Resets;
}

export const emptyProgress = (): Progress => ({ cards: {}, days: {}, resets: { cards: {} } });

export type CardProgress = Record<string, Partial<Record<Direction, Schedule>>>;

const FORMAT = "amky-fortschritt-v1";
const DIRECTIONS: Direction[] = ["front", "back"];
const METHODS: Method[] = ["cards", "quiz", "audio"];

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isTime = (value: unknown) => typeof value === "string" && !Number.isNaN(Date.parse(value));

/** null, wenn die Datei beschädigt ist oder ein fremdes Format hat */
export function parseProgress(json: string): Progress | null {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isObject(data) || data.format !== FORMAT || !isObject(data.cards)) return null;
  const days = data.days ?? {}; // fehlt in Dateien aus Schritt 3
  if (!isObject(days) || !Object.values(days).every(isDay)) return null;
  const resets = data.resets ?? { cards: {} }; // fehlt, solange nie etwas zurückgesetzt wurde
  if (!isResets(resets)) return null;
  const valid = Object.values(data.cards).every(
    (entry) =>
      isObject(entry) &&
      Object.values(entry).every((s) => isObject(s) && isTime(s.dueAt) && isTime(s.lastReviewAt)),
  );
  return valid ? { cards: data.cards as CardProgress, days: days as Days, resets } : null;
}

const isResets = (value: unknown): value is Resets =>
  isObject(value) &&
  (value.all === undefined || isTime(value.all)) &&
  isObject(value.cards) &&
  Object.values(value.cards).every(isTime);

function isDay(day: unknown): boolean {
  return (
    isObject(day) &&
    Object.values(day).every(
      (activity) =>
        isObject(activity) &&
        [activity.correct, activity.total, activity.seconds].every(Number.isFinite),
    )
  );
}

export const formatProgress = ({ cards, days, resets }: Progress) =>
  JSON.stringify({ format: FORMAT, resets, days, cards }, null, 1);

const isAfter = (a: string, b: string | undefined) =>
  b === undefined || Date.parse(a) > Date.parse(b);

/** Das jeweils späteste Zurücksetzen aus allen Dateien */
export function mergeResets(all: Progress[]): Resets {
  const merged: Resets = { cards: {} };
  for (const { resets } of all) {
    if (resets.all && isAfter(resets.all, merged.all)) merged.all = resets.all;
    for (const [id, time] of Object.entries(resets.cards)) {
      if (isAfter(time, merged.cards[id])) merged.cards[id] = time;
    }
  }
  return merged;
}

/**
 * Entfernt alles, was vor dem Zurücksetzen gelernt wurde. Tage haben keine Uhrzeit: Kennt eine
 * Datei das Zurücksetzen noch nicht, fällt darum der ganze Tag weg, an dem es geschah.
 */
export function applyResets({ cards, days, resets: own }: Progress, resets: Resets): Progress {
  const { all } = resets;
  const known = all === undefined || (own.all !== undefined && !isAfter(all, own.all));
  const lastDay = known ? "" : dayKey(new Date(all));
  const kept: CardProgress = {};
  for (const [id, entry] of Object.entries(cards)) {
    for (const direction of DIRECTIONS) {
      const schedule = entry[direction];
      if (
        schedule &&
        isAfter(schedule.lastReviewAt, all) &&
        isAfter(schedule.lastReviewAt, resets.cards[id])
      ) {
        setSchedule(kept, id, direction, schedule);
      }
    }
  }
  return {
    cards: kept,
    days: Object.fromEntries(Object.entries(days).filter(([date]) => date > lastDay)),
    resets,
  };
}

/** Setzt einzelne Karten auf neu, in beiden Richtungen. Die Statistik bleibt. */
export function resetCards(progress: Progress, ids: string[], now: Date): Progress {
  const times = Object.fromEntries(ids.map((id) => [id, now.toISOString()]));
  return applyResets(progress, { ...progress.resets, cards: { ...progress.resets.cards, ...times } });
}

/** Setzt Karten und Statistik zurück. Frühere Zeitpunkte einzelner Karten sind damit erledigt. */
export const resetAll = (now: Date): Progress => ({
  ...emptyProgress(),
  resets: { all: now.toISOString(), cards: {} },
});

/** Tage werden über alle Geräte addiert, darum darf jedes Gerät nur einmal vorkommen. */
export function mergeProgress(files: Progress[]): Progress {
  const resets = mergeResets(files);
  const all = files.map((progress) => applyResets(progress, resets));
  const days: Days = {};
  for (const progress of all) {
    for (const [date, day] of Object.entries(progress.days)) {
      for (const method of METHODS) {
        const activity = day[method];
        if (activity) addActivity(days, date, method, activity);
      }
    }
  }
  return { cards: mergeCards(all.map(({ cards }) => cards)), days, resets };
}

export function addActivity(days: Days, date: string, method: Method, added: Activity): void {
  const before = days[date]?.[method] ?? { correct: 0, total: 0, seconds: 0 };
  days[date] = {
    ...days[date],
    [method]: {
      correct: before.correct + added.correct,
      total: before.total + added.total,
      seconds: Math.round((before.seconds + added.seconds) * 10) / 10,
    },
  };
}

/** Pro Karte und Richtung gilt die letzte Bewertung, egal von welchem Gerät. */
function mergeCards(all: CardProgress[]): CardProgress {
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
