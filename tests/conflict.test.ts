import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { resolveConflict } from "../src/conflict.ts";
import type { Chapter } from "../src/format.ts";
import { findDuplicateChapter, resolveIdCollisions } from "../src/library.ts";

const existing: Chapter = JSON.parse(
  readFileSync(new URL("../testdaten/bash-dateien-grundbefehle.json", import.meta.url), "utf8"),
);

function decisionAfter(change: (chapter: Chapter) => void) {
  const incoming = structuredClone(existing);
  change(incoming);
  return resolveConflict(existing, incoming);
}

test("gleiche Fassung wird behalten", () => {
  assert.equal(decisionAfter(() => {}), "keep");
});

test("kommt nur etwas dazu, wird ersetzt", () => {
  assert.equal(decisionAfter((c) => c.cards.push({ id: "neu", front: "a", back: "b" })), "replace");
  assert.equal(resolveConflict({ ...existing, audio: undefined }, { ...existing, audio: "audio/a.mp3" }), "replace");
});

test("eigene Änderungen gehen nie still verloren", () => {
  assert.equal(decisionAfter((c) => (c.cards[0].back = "anders")), "ask");
  assert.equal(resolveConflict({ ...existing, audio: "audio/eigen.mp3" }, { ...existing, audio: "audio/a.mp3" }), "ask");
  assert.equal(resolveConflict({ ...existing, audio: "audio/eigen.mp3" }, { ...existing, audio: undefined }), "ask");
});

test("fehlt eine alte id bei Karten oder Quiz, wird gefragt", () => {
  assert.equal(decisionAfter((c) => c.cards.pop()), "ask");
  assert.equal(decisionAfter((c) => c.quiz.pop()), "ask");
  assert.equal(decisionAfter((c) => (c.cards[0].id = "umbenannt")), "ask");
});

test("Als Kopie importieren an bereits belegtem Zielort löst immer eine Rückfrage (ask) statt stilles Ersetzen aus", () => {
  const targetExisting: Chapter = {
    format: "lernapp-v1",
    topic: "Ziel",
    subtopic: "Ordner",
    chapter: existing.chapter,
    cards: [{ id: "ziel-001", front: "Eigene Karte am Ziel", back: "Darf nicht still weg" }],
    quiz: [],
  };
  const copyIntoTarget: Chapter = {
    ...structuredClone(existing),
    topic: targetExisting.topic,
    subtopic: targetExisting.subtopic,
  };

  // Original im anderen Ordner wird als Duplikat erkannt
  assert.equal(findDuplicateChapter(copyIntoTarget, [existing]), existing);

  // Nach «Als Kopie importieren» bekommt die Kopie neue IDs
  const resolvedCopy = resolveIdCollisions(copyIntoTarget, [existing]);
  assert.ok(resolvedCopy.renamedCount > 0);

  // Am Zielort liegt aber schon `targetExisting` -> Konfliktprüfung MUSS "ask" liefern
  assert.equal(resolveConflict(targetExisting, resolvedCopy.chapter), "ask");
});
