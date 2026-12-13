// Aufholmodus (bei Rückstand in überschaubaren Paketen lernen) und Prüfungsplan (Datum pro Thema -> X Karten/Tag).
import type { Card } from "./format.ts";
import { cardMastery } from "./mastery.ts";
import type { CardProgress } from "./progress.ts";

export interface CatchUpPlan {
  totalDue: number;
  overdueCount: number;
  isBacklog: boolean;
  batch: Card[];
  estimatedDays: number;
}

/**
 * Plant eine überschaubare Aufhol-Runde:
 * Älteste überfällige Karten zuerst, dann heute fällige/vorgemerkte, dann neue Karten.
 */
export function buildCatchUpPlan(
  cards: readonly Card[],
  progress: CardProgress,
  now: Date,
  chunkSize = 20,
  flagged: ReadonlySet<string> = new Set(),
): CatchUpPlan {
  const safeChunk = Math.max(5, Math.round(chunkSize));
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const tomorrowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();

  const overdue: { card: Card; due: number }[] = [];
  const dueToday: Card[] = [];
  const marked: Card[] = [];
  const fresh: Card[] = [];

  for (const card of cards) {
    const sched = progress[card.id]?.front;
    if (sched) {
      const due = Date.parse(sched.dueAt);
      if (!Number.isNaN(due) && due < todayStart) {
        overdue.push({ card, due });
        continue;
      }
      if (!Number.isNaN(due) && due < tomorrowStart) {
        dueToday.push(card);
        continue;
      }
      if (flagged.has(card.id)) {
        marked.push(card);
      }
    } else {
      if (flagged.has(card.id)) marked.push(card);
      else fresh.push(card);
    }
  }

  overdue.sort((a, b) => a.due - b.due);
  const ordered = [...overdue.map((x) => x.card), ...marked, ...dueToday, ...fresh];
  const totalDue = ordered.length;
  return {
    totalDue,
    overdueCount: overdue.length,
    isBacklog: totalDue > safeChunk,
    batch: ordered.slice(0, safeChunk),
    estimatedDays: totalDue > 0 ? Math.ceil(totalDue / safeChunk) : 0,
  };
}

export interface ExamPlan {
  topic: string;
  examDate: string;
  daysLeft: number;
  totalCards: number;
  remainingCards: number;
  cardsPerDay: number;
  status: "past" | "today" | "upcoming";
}

/** Berechnet aus dem Prüfungsdatum (JJJJ-MM-TT) die verbleibenden Tage und Karten pro Tag. */
export function buildExamPlan(
  topic: string,
  cards: readonly Card[],
  progress: CardProgress,
  examDate: string,
  now: Date,
): ExamPlan {
  const [y, m, d] = examDate.split("-").map(Number);
  const examDay = new Date(y, (m || 1) - 1, d || 1);
  const todayDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msPerDay = 24 * 60 * 60 * 1000;
  const daysLeft = Math.round((examDay.getTime() - todayDay.getTime()) / msPerDay);

  const examEnd = examDay.getTime() + msPerDay;
  let remainingCards = 0;
  for (const card of cards) {
    const level = cardMastery(card.id, progress);
    if (level === "new" || level === "learning") {
      remainingCards++;
      continue;
    }
    const sched = progress[card.id]?.front;
    if (sched && Date.parse(sched.dueAt) < examEnd) {
      remainingCards++;
    }
  }

  const status: ExamPlan["status"] = daysLeft < 0 ? "past" : daysLeft === 0 ? "today" : "upcoming";
  const cardsPerDay = daysLeft > 0 ? Math.ceil(remainingCards / daysLeft) : remainingCards;

  return {
    topic,
    examDate,
    daysLeft,
    totalCards: cards.length,
    remainingCards,
    cardsPerDay,
    status,
  };
}
