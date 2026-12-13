// Lokale Speicherung für Ranked-Bestwerte und vorgemerkte Karten (kein Server, kein FSRS-Eingriff)
import {
  clearFlaggedCards,
  parseRankedState,
  recordRankedRun,
  type RankInfo,
  type RankedRecord,
  type RankedState,
} from "./ranked.ts";

const KEY = "amky-ranked-v1";

function load(): RankedState {
  try {
    return parseRankedState(localStorage.getItem(KEY));
  } catch {
    return parseRankedState(null);
  }
}

function save(state: RankedState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Speicher voll oder gesperrt: Spiel bleibt bedienbar
  }
}

export const scopeKeyFor = (path: readonly string[]) => path.join("/");

export function getRankedRecord(scopeKey: string): RankedRecord | null {
  return load().records[scopeKey] ?? null;
}

export function saveRankedRun(
  scopeKey: string,
  score: number,
  maxScore: number,
  bestStreak: number,
  wrongCardIds: readonly string[],
): { record: RankedRecord; isNewBest: boolean; previousBest: number; rank: RankInfo } {
  const result = recordRankedRun(
    load(),
    scopeKey,
    score,
    maxScore,
    bestStreak,
    wrongCardIds,
    new Date().toISOString(),
  );
  save(result.state);
  return {
    record: result.state.records[scopeKey],
    isNewBest: result.isNewBest,
    previousBest: result.previousBest,
    rank: result.rank,
  };
}

export function getFlaggedCards(): Set<string> {
  return new Set(load().flaggedCards);
}

export function flagCard(cardId: string): void {
  const current = load();
  if (current.flaggedCards.includes(cardId)) return;
  save({ ...current, flaggedCards: [...current.flaggedCards, cardId] });
}

export function unflagCard(cardId: string): void {
  const current = load();
  if (!current.flaggedCards.includes(cardId)) return;
  save(clearFlaggedCards(current, [cardId]));
}

export function clearFlagged(cardIds?: readonly string[]): void {
  const current = load();
  if (current.flaggedCards.length === 0) return;
  save(clearFlaggedCards(current, cardIds));
}
