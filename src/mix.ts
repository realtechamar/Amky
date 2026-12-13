// Mix-Modus (Interleaving): Karten aus mehreren Themen oder Unterthemen abwechselnd mischen
import type { Card, Chapter } from "./format.ts";
import { shuffle } from "./ranked.ts";

export interface MixedCard {
  card: Card;
  /** Herkunft der Karte, z. B. „Bash · Dateien“ */
  label: string;
  groupKey: string;
}

export const subtopicKey = (topic: string, subtopic: string) => `${topic}\0${subtopic}`;

/**
 * Gruppiert alle Karten der gewählten Unterthemen für das Interleaving.
 * Jedes gewählte Unterthema bildet eine eigene Gruppe.
 */
export function collectMixGroups(
  chapters: readonly Chapter[],
  selectedKeys: ReadonlySet<string>,
): MixedCard[][] {
  const groups = new Map<string, MixedCard[]>();
  for (const chapter of chapters) {
    const key = subtopicKey(chapter.topic, chapter.subtopic);
    if (!selectedKeys.has(key) || chapter.cards.length === 0) continue;
    const label = `${chapter.topic} · ${chapter.subtopic}`;
    const list = groups.get(key) ?? [];
    for (const card of chapter.cards) {
      list.push({ card, label, groupKey: key });
    }
    groups.set(key, list);
  }
  return [...groups.values()];
}

/**
 * Mischt Gruppen abwechselnd (echtes Interleaving):
 * - Innerhalb jeder Gruppe werden die Karten zufällig gemischt.
 * - Pro Runde wird aus jeder noch aktiven Gruppe eine Karte gezogen, in gemischter Gruppenfolge.
 * - Am Rundenübergang wird vermieden, dass dieselbe Gruppe zweimal hintereinander kommt,
 *   solange mindestens zwei Gruppen übrig sind.
 */
export function interleaveCards(
  groups: readonly (readonly MixedCard[])[],
  random: () => number = Math.random,
): MixedCard[] {
  const queues = groups
    .filter((group) => group.length > 0)
    .map((group) => shuffle(group, random));

  const result: MixedCard[] = [];
  let lastGroup = "";

  while (queues.length > 0) {
    const order = shuffle(queues.map((_, i) => i), random);
    // Vermeidet doppelte Gruppe an der Rundengrenze, falls mehrere Gruppen übrig sind.
    if (order.length > 1 && queues[order[0]][0].groupKey === lastGroup) {
      [order[0], order[1]] = [order[1], order[0]];
    }
    for (const index of order) {
      const next = queues[index].shift();
      if (next) {
        result.push(next);
        lastGroup = next.groupKey;
      }
    }
    for (let i = queues.length - 1; i >= 0; i--) {
      if (queues[i].length === 0) queues.splice(i, 1);
    }
  }

  return result;
}
