// Lokaler Fortschritt für die Lernmethode «Tippen» (WPM & Genauigkeit pro Tag).
// Bleibt bewusst ausserhalb von amky-fortschritt-v1 (kein Einfluss auf FSRS, keine Formatänderung).
import { dayKey } from "./stats.ts";

export interface TypingDayStats {
  sessions: number;
  lines: number;
  wpmSum: number;
  bestWpm: number;
  accuracySum: number;
}

export interface TypingHistory {
  days: Record<string, TypingDayStats>;
}

export interface TypingRunResult {
  date: string;
  wpm: number;
  accuracy: number;
  lines: number;
}

export interface TypingStatsSummary {
  totalSessions: number;
  totalLines: number;
  bestWpm: number;
  todayWpm: number | null;
  todayAccuracy: number | null;
  weekWpm: number | null;
  weekAccuracy: number | null;
}

const STORAGE_KEY = "amky-tippen-v1";

export const emptyTypingHistory = (): TypingHistory => ({ days: {} });

export function recordTypingRun(history: TypingHistory, run: TypingRunResult): TypingHistory {
  const prev = history.days[run.date] ?? {
    sessions: 0,
    lines: 0,
    wpmSum: 0,
    bestWpm: 0,
    accuracySum: 0,
  };
  return {
    days: {
      ...history.days,
      [run.date]: {
        sessions: prev.sessions + 1,
        lines: prev.lines + Math.max(0, run.lines),
        wpmSum: prev.wpmSum + Math.max(0, run.wpm),
        bestWpm: Math.max(prev.bestWpm, Math.max(0, run.wpm)),
        accuracySum: prev.accuracySum + Math.max(0, Math.min(100, run.accuracy)),
      },
    },
  };
}

export function loadTypingHistory(): TypingHistory {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyTypingHistory();
    const parsed = JSON.parse(raw) as Partial<TypingHistory>;
    if (!parsed || typeof parsed.days !== "object" || parsed.days === null) {
      return emptyTypingHistory();
    }
    return { days: parsed.days as Record<string, TypingDayStats> };
  } catch {
    return emptyTypingHistory();
  }
}

export function saveTypingRun(run: TypingRunResult): TypingHistory {
  const next = recordTypingRun(loadTypingHistory(), run);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Speicher voll oder gesperrt: App bleibt bedienbar
  }
  return next;
}

export function clearTypingHistory(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignorieren
  }
}

export function summarizeTypingStats(history: TypingHistory, today: Date): TypingStatsSummary {
  const todayKey = dayKey(today);
  const weekCutoff = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
  const weekKey = dayKey(weekCutoff);

  let totalSessions = 0;
  let totalLines = 0;
  let bestWpm = 0;
  let weekSessions = 0;
  let weekWpmSum = 0;
  let weekAccSum = 0;

  for (const [date, entry] of Object.entries(history.days)) {
    if (!entry || entry.sessions <= 0) continue;
    totalSessions += entry.sessions;
    totalLines += entry.lines;
    bestWpm = Math.max(bestWpm, entry.bestWpm);
    if (date >= weekKey && date <= todayKey) {
      weekSessions += entry.sessions;
      weekWpmSum += entry.wpmSum;
      weekAccSum += entry.accuracySum;
    }
  }

  const todayEntry = history.days[todayKey];
  return {
    totalSessions,
    totalLines,
    bestWpm,
    todayWpm: todayEntry && todayEntry.sessions > 0 ? Math.round(todayEntry.wpmSum / todayEntry.sessions) : null,
    todayAccuracy: todayEntry && todayEntry.sessions > 0 ? Math.round(todayEntry.accuracySum / todayEntry.sessions) : null,
    weekWpm: weekSessions > 0 ? Math.round(weekWpmSum / weekSessions) : null,
    weekAccuracy: weekSessions > 0 ? Math.round(weekAccSum / weekSessions) : null,
  };
}
