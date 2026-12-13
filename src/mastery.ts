// Beherrschungsstufen nach layout-v2.md:
// Neu = nie gelernt · Lernen = Stabilität < 7 Tage · Sicher = 7–30 Tage · Gemeistert = > 30 Tage
import type { Card } from "./format.ts";
import type { CardProgress, Schedule } from "./progress.ts";

export type MasteryLevel = "new" | "learning" | "familiar" | "mastered";

export interface MasteryCounts {
  new: number;
  learning: number;
  familiar: number;
  mastered: number;
  total: number;
}

export const MASTERY_LABELS: Record<MasteryLevel, string> = {
  new: "Neu",
  learning: "Lernen",
  familiar: "Sicher",
  mastered: "Gemeistert",
};

function scheduleStability(schedule: Schedule | undefined): number | null {
  if (!schedule) return null;
  const stability = Number(schedule.stability);
  if (Number.isFinite(stability) && stability >= 0) return stability;
  // Fallback, falls ein alter FSRS-Eintrag nur dueAt/lastReviewAt hat: geschätztes Intervall in Tagen
  const span = (Date.parse(schedule.dueAt) - Date.parse(schedule.lastReviewAt)) / 86_400_000;
  return Number.isFinite(span) && span >= 0 ? span : 0;
}

/** Ermittelt die Beherrschungsstufe einer einzelnen Karte aus ihrem FSRS-Fortschritt. */
export function cardMastery(cardId: string, progress: CardProgress): MasteryLevel {
  const entry = progress[cardId];
  if (!entry) return "new";
  const stabilities = [scheduleStability(entry.front), scheduleStability(entry.back)].filter(
    (v): v is number => v !== null,
  );
  if (stabilities.length === 0) return "new";
  const best = Math.max(...stabilities);
  if (best < 7) return "learning";
  if (best <= 30) return "familiar";
  return "mastered";
}

/** Zählt Neu, Lernen, Sicher und Gemeistert über eine Liste von Karten. */
export function countMastery(cards: readonly Card[], progress: CardProgress): MasteryCounts {
  const counts: MasteryCounts = { new: 0, learning: 0, familiar: 0, mastered: 0, total: cards.length };
  for (const card of cards) {
    counts[cardMastery(card.id, progress)]++;
  }
  return counts;
}

/** Prozentanteile (0–100) für den gestapelten Beherrschungsbalken. */
export function masteryPercentages(counts: MasteryCounts): Record<MasteryLevel, number> {
  if (counts.total <= 0) return { new: 0, learning: 0, familiar: 0, mastered: 0 };
  const pct = (value: number) => Math.round((value / counts.total) * 100);
  return {
    new: pct(counts.new),
    learning: pct(counts.learning),
    familiar: pct(counts.familiar),
    mastered: pct(counts.mastered),
  };
}

/** Schwierige Karten für den Filter „Nur schwierige“ auf der Kapitelseite. */
export function isDifficultCard(
  cardId: string,
  progress: CardProgress,
  flagged: ReadonlySet<string> = new Set(),
): boolean {
  if (flagged.has(cardId)) return true;
  const entry = progress[cardId];
  if (!entry) return false;
  for (const schedule of [entry.front, entry.back]) {
    if (!schedule) continue;
    const stability = scheduleStability(schedule);
    if (stability !== null && stability < 7) return true;
    const difficulty = Number(schedule.difficulty);
    if (Number.isFinite(difficulty) && difficulty >= 7) return true;
  }
  return false;
}
