import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { resolveConflict } from "../src/conflict.ts";
import type { Chapter } from "../src/format.ts";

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

test("sind alle alten ids vorhanden, wird ersetzt", () => {
  assert.equal(decisionAfter((c) => c.cards.push({ id: "neu", front: "a", back: "b" })), "replace");
  assert.equal(decisionAfter((c) => (c.cards[0].back = "korrigiert")), "replace");
});

test("fehlt eine alte id bei Karten oder Quiz, wird gefragt", () => {
  assert.equal(decisionAfter((c) => c.cards.pop()), "ask");
  assert.equal(decisionAfter((c) => c.quiz.pop()), "ask");
  assert.equal(decisionAfter((c) => (c.cards[0].id = "umbenannt")), "ask");
});
