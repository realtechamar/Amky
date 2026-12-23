// Lernfortschritt: Jedes Gerät schreibt nur seine eigene Datei, gelesen werden alle.
import type { Chapter } from "./format.ts";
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

/** true, wenn der Fortschritt mindestens eine Karte, einen Lerntag oder ein Zurücksetzen enthält. */
export function hasProgressData(progress: Progress): boolean {
  return (
    Object.keys(progress.cards).length > 0 ||
    Object.keys(progress.days).length > 0 ||
    Object.keys(progress.resets.cards).length > 0 ||
    progress.resets.all !== undefined
  );
}

/** Filtert einen Fortschritt auf die Karten-IDs der exportierten Kapitel (optional inkl. Tagesstatistik). */
export function filterProgressForChapters(
  progress: Progress,
  chapters: readonly Chapter[],
  includeDays = true,
): Progress {
  const allowedIds = new Set(chapters.flatMap((chapter) => chapter.cards.map((card) => card.id)));
  const cards: CardProgress = {};
  for (const [id, entry] of Object.entries(progress.cards)) {
    if (allowedIds.has(id)) cards[id] = { ...entry };
  }
  const resetCardsMap: Record<string, string> = {};
  for (const [id, time] of Object.entries(progress.resets.cards)) {
    if (allowedIds.has(id)) resetCardsMap[id] = time;
  }
  const days: Days = {};
  if (includeDays) {
    for (const [date, day] of Object.entries(progress.days)) {
      const copy: Day = {};
      for (const method of METHODS) {
        const act = day[method];
        if (act) copy[method] = { ...act };
      }
      if (Object.keys(copy).length > 0) days[date] = copy;
    }
  }
  return {
    cards,
    days,
    resets: {
      ...(includeDays && progress.resets.all !== undefined ? { all: progress.resets.all } : {}),
      cards: resetCardsMap,
    },
  };
}

/** Überträgt Karten-IDs im Fortschritt nach einer automatischen ID-Umbenennung beim Import. */
export function remapProgressIds(
  progress: Progress,
  idMap: ReadonlyMap<string, string>,
): Progress {
  if (idMap.size === 0) return progress;
  const cards: CardProgress = {};
  for (const [id, entry] of Object.entries(progress.cards)) {
    cards[idMap.get(id) ?? id] = { ...entry };
  }
  const resetCardsMap: Record<string, string> = {};
  for (const [id, time] of Object.entries(progress.resets.cards)) {
    resetCardsMap[idMap.get(id) ?? id] = time;
  }
  return {
    cards,
    days: progress.days,
    resets: { ...progress.resets, cards: resetCardsMap },
  };
}

export interface ProgressMergeResult {
  merged: Progress;
  /** Anzahl Karten-Richtungen, die neu übernommen oder aktualisiert wurden. */
  updatedCards: number;
  /** Anzahl Karten-Richtungen, bei denen lokal bereits ein neuerer Stand vorlag. */
  keptNewerCards: number;
}

/**
 * Führt importierten Fortschritt (z. B. aus einem Amky-ZIP) zerstörungsfrei in den eigenen
 * Stand ein: pro Karte/Richtung gilt immer das neuere `lastReviewAt`, neuere Stände (auch aus
 * `otherDeviceCards`) werden nie überschrieben, und Tagesstatistiken bleiben idempotent.
 */
export function mergeImportedProgress(
  own: Progress,
  importedList: readonly Progress[],
  otherDeviceCards: CardProgress = {},
): ProgressMergeResult {
  if (importedList.length === 0) {
    return { merged: own, updatedCards: 0, keptNewerCards: 0 };
  }

  // Karten-Resets aus eigenem Stand und Importen kombinieren (jeweils neuester Zeitstempel).
  // Ein fremdes resets.all löscht nur veraltete Einträge innerhalb der jeweiligen Import-Datei,
  // nicht jedoch neuere lokale Daten auf diesem Gerät.
  const combinedCardResets: Record<string, string> = { ...own.resets.cards };
  for (const imp of importedList) {
    for (const [id, time] of Object.entries(imp.resets.cards)) {
      if (isAfter(time, combinedCardResets[id])) combinedCardResets[id] = time;
    }
  }
  const ownEffectiveResets: Resets = {
    ...(own.resets.all !== undefined ? { all: own.resets.all } : {}),
    cards: combinedCardResets,
  };

  const cleanedOwn = applyResets(own, ownEffectiveResets);
  const cards: CardProgress = {};
  for (const [id, entry] of Object.entries(cleanedOwn.cards)) {
    cards[id] = { ...entry };
  }
  const days: Days = {};
  for (const [date, day] of Object.entries(cleanedOwn.days)) {
    const copy: Day = {};
    for (const method of METHODS) {
      const act = day[method];
      if (act) copy[method] = { ...act };
    }
    if (Object.keys(copy).length > 0) days[date] = copy;
  }

  let updatedCards = 0;
  let keptNewerCards = 0;

  for (const rawImp of importedList) {
    // Erst eigene Resets der Import-Datei, dann lokale Resets anwenden.
    const impResets: Resets = {
      ...(rawImp.resets.all !== undefined && isAfter(rawImp.resets.all, own.resets.all)
        ? { all: rawImp.resets.all }
        : own.resets.all !== undefined
          ? { all: own.resets.all }
          : {}),
      cards: combinedCardResets,
    };
    const cleanedImp = applyResets(rawImp, impResets);

    for (const [id, entry] of Object.entries(cleanedImp.cards)) {
      for (const direction of DIRECTIONS) {
        const incoming = entry[direction];
        if (!incoming) continue;
        const ownExisting = cards[id]?.[direction];
        const otherExisting = otherDeviceCards[id]?.[direction];
        const latestKnown =
          ownExisting && otherExisting
            ? Date.parse(ownExisting.lastReviewAt) >= Date.parse(otherExisting.lastReviewAt)
              ? ownExisting
              : otherExisting
            : (ownExisting ?? otherExisting);

        if (!latestKnown) {
          setSchedule(cards, id, direction, incoming);
          updatedCards++;
        } else {
          const incomingTime = Date.parse(incoming.lastReviewAt);
          const knownTime = Date.parse(latestKnown.lastReviewAt);
          if (incomingTime > knownTime) {
            setSchedule(cards, id, direction, incoming);
            updatedCards++;
          } else if (knownTime > incomingTime) {
            keptNewerCards++;
          }
        }
      }
    }

    // Tagesstatistik idempotent übernehmen (Maximum je Tag/Methode verhindert Verdopplung).
    for (const [date, day] of Object.entries(cleanedImp.days)) {
      for (const method of METHODS) {
        const incoming = day[method];
        if (!incoming) continue;
        const before = days[date]?.[method];
        if (!before) {
          days[date] = { ...days[date], [method]: { ...incoming } };
        } else {
          days[date] = {
            ...days[date],
            [method]: {
              correct: Math.max(before.correct, incoming.correct),
              total: Math.max(before.total, incoming.total),
              seconds: Math.max(before.seconds, incoming.seconds),
            },
          };
        }
      }
    }
  }

  return {
    merged: { cards, days, resets: ownEffectiveResets },
    updatedCards,
    keptNewerCards,
  };
}
