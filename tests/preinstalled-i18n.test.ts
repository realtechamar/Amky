import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseChapter } from "../src/format.ts";
import { placePreinstalledChapter } from "../src/lesson-prepare.ts";
import { createPreinstalledLocalizer } from "../src/preinstalled-i18n.ts";

const FILES = [
  "codesys-grundlagen-einstieg.json",
  "mathematik-algebra-regeln.json",
  "digitaltechnik-grundlagen-einstieg.json",
];

function loadPair() {
  const deFiles: Record<string, string> = {};
  const enFiles: Record<string, string> = {};
  for (const name of FILES) {
    deFiles[`/src/vorinstalliert/${name}`] = readFileSync(`src/vorinstalliert/${name}`, "utf8");
    enFiles[`/src/vorinstalliert/en/${name}`] = readFileSync(`src/vorinstalliert/en/${name}`, "utf8");
  }
  return { deFiles, enFiles };
}

test("Englische vorinstallierte Themen sind gültiges lernapp-v1 und haben exakt dieselben IDs", () => {
  const { deFiles, enFiles } = loadPair();
  for (const name of FILES) {
    const deRes = parseChapter(deFiles[`/src/vorinstalliert/${name}`]);
    const enRes = parseChapter(enFiles[`/src/vorinstalliert/en/${name}`]);
    assert.equal(deRes.ok, true, `DE ${name} ungültig`);
    assert.equal(enRes.ok, true, `EN ${name} ungültig`);
    if (!deRes.ok || !enRes.ok) continue;

    assert.deepEqual(
      enRes.chapter.cards.map((c) => c.id),
      deRes.chapter.cards.map((c) => c.id),
      `Karten-IDs weichen ab in ${name}`,
    );
    assert.deepEqual(
      enRes.chapter.quiz.map((q) => q.id),
      deRes.chapter.quiz.map((q) => q.id),
      `Quiz-IDs weichen ab in ${name}`,
    );
  }
});

test("Sprachwechsel übersetzt installierte Beispielthemen zerstörungsfrei und erhält Nutzeränderungen", () => {
  const { deFiles, enFiles } = loadPair();
  const localizer = createPreinstalledLocalizer(deFiles, enFiles);

  const parsedDe = parseChapter(deFiles["/src/vorinstalliert/codesys-grundlagen-einstieg.json"]);
  assert.equal(parsedDe.ok, true);
  if (!parsedDe.ok) return;

  const installed = placePreinstalledChapter(parsedDe.chapter);
  // Eine Karte vom Nutzer geändert:
  installed.cards[0] = { ...installed.cards[0], back: "Meine eigene Antwort" };

  const asEn = localizer.localizeChapter(installed, "en");
  assert.equal(asEn.topic, "Preinstalled");
  assert.equal(asEn.subtopic, "CODESYS – Fundamentals");
  assert.equal(asEn.chapter, "Getting Started");
  // Geänderte Karte bleibt unangetastet:
  assert.equal(asEn.cards[0].back, "Meine eigene Antwort");
  // Unveränderte Karte wird übersetzt:
  assert.equal(asEn.cards[1].front, "What does PLC stand for?");
  assert.equal(asEn.cards[1].id, installed.cards[1].id);
  // Quiz wird übersetzt:
  assert.equal(asEn.quiz[0].question, "What is the assignment operator in ST?");
  assert.equal(asEn.quiz[0].id, installed.quiz[0].id);

  // Zurück nach Deutsch:
  const backToDe = localizer.localizeChapter(asEn, "de");
  assert.equal(backToDe.topic, "Vorinstalliert");
  assert.equal(backToDe.subtopic, "CODESYS – Grundlagen");
  assert.equal(backToDe.chapter, "Einstieg");
  assert.equal(backToDe.cards[0].back, "Meine eigene Antwort");
  assert.equal(backToDe.cards[1].front, "Wofür steht SPS?");
});

test("Eigene Kapitel bleiben beim Sprachwechsel unverändert", () => {
  const { deFiles, enFiles } = loadPair();
  const localizer = createPreinstalledLocalizer(deFiles, enFiles);

  const own = {
    format: "lernapp-v1" as const,
    topic: "Vorinstalliert",
    subtopic: "Eigen",
    chapter: "Test",
    cards: [{ id: "own-001", front: "Frage", back: "Antwort" }],
    quiz: [],
  };
  assert.deepEqual(localizer.localizeChapter(own, "en"), own);
});
