import type { Chapter } from "./format.ts";

/** replace = ersetzen, keep = gespeicherte Fassung behalten, ask = nachfragen */
export type ConflictDecision = "replace" | "keep" | "ask";

/** Entscheidet, was passiert, wenn ein importiertes Kapitel schon gespeichert ist. */
export function resolveConflict(existing: Chapter, incoming: Chapter): ConflictDecision {
  if (JSON.stringify(existing) === JSON.stringify(incoming)) return "keep";

  // Der Lernfortschritt hängt an den ids, deshalb darf keine still verschwinden.
  const incomingIds = new Set(allIds(incoming));
  return allIds(existing).every((id) => incomingIds.has(id)) ? "replace" : "ask";
}

function allIds({ cards, quiz }: Chapter): string[] {
  return [...cards, ...quiz].map((entry) => entry.id);
}
