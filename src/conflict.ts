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
  const audioOk = (existing.audio ?? incoming.audio) === incoming.audio;
  const scriptOk = (existing.script ?? incoming.script) === incoming.script;
  const typingOk = existing.typing === undefined ||
    JSON.stringify(existing.typing) === JSON.stringify(incoming.typing);
  return unchanged && audioOk && scriptOk && typingOk ? "replace" : "ask";
}
