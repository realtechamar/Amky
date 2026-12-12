// Statistiken: Punkte, Trefferquote, Lernzeit und Serie
import type { Activity, Days } from "./progress.ts";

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
