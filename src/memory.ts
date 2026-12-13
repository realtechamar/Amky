// Minispiel Memory: Paare aus Vorder- und Rückseite der bestehenden Lernkarten
import type { Card } from "./format.ts";
import { shuffle } from "./ranked.ts";

export const MEMORY_PAIR_COUNTS = [4, 6, 8] as const;

export interface MemoryTile {
  tileId: string;
  cardId: string;
  side: "front" | "back";
  text: string;
}

/** Erstellt ein gemischtes Memory-Brett aus `pairCount` Karten (je 1 Vorder- und 1 Rückseite). */
export function buildMemoryBoard(
  cards: readonly Card[],
  pairCount: number,
  random: () => number = Math.random,
): MemoryTile[] {
  const usable = cards.filter((card) => card.front.trim() && card.back.trim());
  const chosen = shuffle(usable, random).slice(0, Math.max(0, Math.min(pairCount, usable.length)));
  const tiles: MemoryTile[] = chosen.flatMap((card) => [
    { tileId: `${card.id}:front`, cardId: card.id, side: "front", text: card.front },
    { tileId: `${card.id}:back`, cardId: card.id, side: "back", text: card.back },
  ]);
  return shuffle(tiles, random);
}

/** Zwei Karten bilden ein Paar, wenn sie zur selben Lernkarte gehören (Vorder- und Rückseite). */
export function isMemoryMatch(a: MemoryTile, b: MemoryTile): boolean {
  return a.tileId !== b.tileId && a.cardId === b.cardId && a.side !== b.side;
}
