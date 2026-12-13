import assert from "node:assert/strict";
import test from "node:test";
import type { Chapter } from "../src/format.ts";
import { collectMixGroups, interleaveCards, subtopicKey } from "../src/mix.ts";

const makeChapter = (topic: string, subtopic: string, count: number): Chapter => ({
  format: "lernapp-v1",
  topic,
  subtopic,
  chapter: "Kapitel 1",
  cards: Array.from({ length: count }, (_, i) => ({
    id: `${topic}-${subtopic}-${i + 1}`,
    front: `Frage ${i + 1}`,
    back: `Antwort ${i + 1}`,
  })),
  quiz: [],
});

test("collectMixGroups sammelt nur gewählte Unterthemen mit Herkunfts-Label", () => {
  const chapters = [
    makeChapter("Bash", "Dateien", 3),
    makeChapter("Bash", "Rechte", 2),
    makeChapter("KI", "Grundlagen", 4),
  ];
  const selected = new Set([subtopicKey("Bash", "Dateien"), subtopicKey("KI", "Grundlagen")]);
  const groups = collectMixGroups(chapters, selected);

  assert.equal(groups.length, 2);
  assert.equal(groups[0].length, 3);
  assert.equal(groups[0][0].label, "Bash · Dateien");
  assert.equal(groups[1].length, 4);
  assert.equal(groups[1][0].label, "KI · Grundlagen");
});

test("interleaveCards mischt mehrere Gruppen abwechselnd ohne direkte Wiederholung", () => {
  const chapters = [
    makeChapter("Bash", "Dateien", 4),
    makeChapter("KI", "Grundlagen", 4),
    makeChapter("Git", "Branches", 4),
  ];
  const keys = new Set(chapters.map((c) => subtopicKey(c.topic, c.subtopic)));
  const groups = collectMixGroups(chapters, keys);

  // Deterministischer Zufallsgenerator
  let seed = 42;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const mixed = interleaveCards(groups, random);
  assert.equal(mixed.length, 12);
  assert.equal(new Set(mixed.map((m) => m.card.id)).size, 12);

  // Bei drei gleich grossen Gruppen dürfen nie zwei Karten derselben Gruppe direkt folgen
  for (let i = 1; i < mixed.length; i++) {
    assert.notEqual(mixed[i].groupKey, mixed[i - 1].groupKey);
  }
});

test("interleaveCards funktioniert auch mit ungleich grossen oder einzelnen Gruppen", () => {
  const chapters = [makeChapter("Bash", "Dateien", 5), makeChapter("KI", "Grundlagen", 1)];
  const keys = new Set(chapters.map((c) => subtopicKey(c.topic, c.subtopic)));
  const mixed = interleaveCards(collectMixGroups(chapters, keys), () => 0.1);
  assert.equal(mixed.length, 6);
  assert.equal(new Set(mixed.map((m) => m.card.id)).size, 6);
  assert.deepEqual(interleaveCards([]), []);
});
