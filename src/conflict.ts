import type { Chapter } from "./format.ts";

/** replace = ersetzen, keep = gespeicherte Fassung behalten, ask = nachfragen */
export type ConflictDecision = "replace" | "keep" | "ask";

/** Entscheidet, was passiert, wenn ein importiertes Kapitel schon gespeichert ist. */
export function resolveConflict(existing: Chapter, incoming: Chapter): ConflictDecision {
  if (JSON.stringify(existing) === JSON.stringify(incoming)) return "keep";

  // Nur Ergänzungen kommen still dazu. Was gespeichert ist, kann der Nutzer selbst bearbeitet haben.
  const entries = ({ cards, quiz }: Chapter) => [...cards, ...quiz].map((entry) => JSON.stringify(entry));
  const kept = new Set(entries(incoming));
  const unchanged = entries(existing).every((entry) => kept.has(entry));
  return unchanged && (existing.audio ?? incoming.audio) === incoming.audio ? "replace" : "ask";
}
