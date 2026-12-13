// Statistiken: Punkte, Trefferquote, Lernzeit, Serie, Tagesreihe, Wiederholungsübersicht und Tagesziel
import type { Card } from "./format.ts";
import type { Activity, CardProgress, Days } from "./progress.ts";

/** Längere Pausen bei einer Karte oder Frage zählen nicht als Lernzeit. */
const MAX_SECONDS = 120;

export class Stopwatch {
  private start = Date.now();

  /** Sekunden seit dem Start oder dem letzten Aufruf */
  lap(): number {
    const now = Date.now();
    const seconds = Math.min(Math.max((now - this.start) / 1000, 0), MAX_SECONDS);
    this.start = now;
    return seconds;
  }
}

/** Datum nach Ortszeit, z. B. „2026-12-12“ */
export function dayKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const daysBefore = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() - days);

export interface Summary {
  /** 1 Punkt pro richtige Antwort im Quiz */
  points: number;
  /** Anteil von 0 bis 1 oder null, wenn es noch nichts auszuwerten gibt */
  quizRate: number | null;
  cardsRate: number | null;
  seconds: number;
}

/** Fasst die letzten Tage zusammen, heute eingeschlossen. Ohne Anzahl: alle Tage. */
export function summarize(days: Days, today: Date, count = Infinity): Summary {
  const first = Number.isFinite(count) ? dayKey(daysBefore(today, count - 1)) : "";
  const selected = Object.entries(days).filter(([date]) => date >= first).map(([, day]) => day);
  const sum = (activities: (Activity | undefined)[], field: keyof Activity) =>
    activities.reduce((total, activity) => total + (activity?.[field] ?? 0), 0);
  const rate = (activities: (Activity | undefined)[]) => {
    const total = sum(activities, "total");
    return total === 0 ? null : sum(activities, "correct") / total;
  };
  const quiz = selected.map((day) => day.quiz);
  const cards = selected.map((day) => day.cards);
  const audio = selected.map((day) => day.audio);
  return {
    points: sum(quiz, "correct"),
    quizRate: rate(quiz),
    cardsRate: rate(cards),
    seconds: sum([...quiz, ...cards, ...audio], "seconds"),
  };
}

/** Tage in Folge mit Lernen. Wer heute noch nicht gelernt hat, verliert die Serie noch nicht. */
export function streak(days: Days, today: Date): number {
  const learned = (before: number) => dayKey(daysBefore(today, before)) in days;
  const start = learned(0) ? 0 : 1;
  let length = 0;
  while (learned(start + length)) length++;
  return length;
}

/** Position in einem Audio, z. B. „3:07“ oder „1:02:07“ */
export function formatTime(seconds: number): string {
  const total = Math.floor(seconds);
  const parts = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
  if (parts[0] === 0) parts.shift();
  return parts.map((part, i) => (i === 0 ? part : String(part).padStart(2, "0"))).join(":");
}

export const formatRate = (rate: number | null) =>
  rate === null ? "–" : `${Math.round(rate * 100)} %`;

export function formatDuration(seconds: number): string {
  if (seconds > 0 && seconds < 60) return "< 1 min";
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export interface DayRepetition {
  date: string;
  cards: number;
  quiz: number;
  total: number;
  active: boolean;
}

/** Chronologische Tagesreihe (z. B. 30 Tage für Balken oder 84 Tage für 12-Wochen-Kalender). */
export function dailyRepetitions(days: Days, today: Date, numDays = 30): DayRepetition[] {
  const result: DayRepetition[] = [];
  for (let i = numDays - 1; i >= 0; i--) {
    const date = dayKey(daysBefore(today, i));
    const entry = days[date];
    const cards = entry?.cards?.total ?? 0;
    const quiz = entry?.quiz?.total ?? 0;
    const total = cards + quiz;
    const active = total > 0 || (entry?.audio?.seconds ?? 0) > 0;
    result.push({ date, cards, quiz, total, active });
  }
  return result;
}

export interface ReviewForecast {
  today: number;
  tomorrow: number;
  week: number;
}

/** Wiederholungsübersicht: heute fällig (inkl. neue & vorgemerkte), morgen, diese Woche (7 Tage). */
export function reviewForecast(
  cards: readonly Card[],
  progress: CardProgress,
  now: Date,
  flagged: ReadonlySet<string> = new Set(),
): ReviewForecast {
  const startOfDay = (offsetDays: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays).getTime();
  const tomorrowStart = startOfDay(1);
  const dayAfterTomorrow = startOfDay(2);
  const weekEnd = startOfDay(7);

  let todayCount = 0;
  let tomorrowCount = 0;
  let weekCount = 0;

  for (const card of cards) {
    if (flagged.has(card.id)) {
      todayCount++;
      weekCount++;
      continue;
    }
    const sched = progress[card.id]?.front;
    if (!sched) {
      todayCount++;
      weekCount++;
      continue;
    }
    const due = Date.parse(sched.dueAt);
    if (Number.isNaN(due) || due < tomorrowStart) {
      todayCount++;
      weekCount++;
    } else if (due < dayAfterTomorrow) {
      tomorrowCount++;
      weekCount++;
    } else if (due < weekEnd) {
      weekCount++;
    }
  }
  return { today: todayCount, tomorrow: tomorrowCount, week: weekCount };
}

export interface DailyGoalStatus {
  done: number;
  goal: number;
  percent: number;
  reached: boolean;
}

/** B3: Fortschritt gegen das konfigurierbare Tagesziel (Karten pro Tag). */
export function dailyGoalStatus(days: Days, today: Date, goal: number): DailyGoalStatus {
  const safeGoal = Math.max(1, Math.round(goal));
  const done = days[dayKey(today)]?.cards?.total ?? 0;
  const percent = Math.min(100, Math.round((done / safeGoal) * 100));
  return { done, goal: safeGoal, percent, reached: done >= safeGoal };
}
