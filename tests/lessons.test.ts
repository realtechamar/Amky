import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import katex from "katex";
import { lessonAction } from "../src/lessons.ts";
import { buildLibrary, foldersIn, topicOrigin, type StoredFile } from "../src/library.ts";
import { tokenize } from "../src/text.ts";

const folder = new URL("../src/lektionen/", import.meta.url);
const files = readdirSync(folder).map((name): StoredFile => [name, readFileSync(new URL(name, folder), "utf8")]);
const { chapters, problems } = buildLibrary(files);

test("alle Lektionen sind gültig, ohne doppelte ids", () => {
  assert.deepEqual(problems, []);
  assert.equal(chapters.length, files.length);
  const topics = foldersIn(chapters, []);
  assert.deepEqual(topics.map(({ name }) => name), ["Boolesche Algebra", "Digitaltechnik-Theorie", "Regeln der Mathematik"]);
  for (const topic of topics) assert.equal(topicOrigin(topic), "Vorinstalliert");
});

test("alle Formeln lassen sich darstellen", () => {
  const texts = chapters.flatMap(({ cards, quiz }) => [
    ...cards.flatMap(({ front, back }) => [front, back]),
    ...quiz.flatMap((q) => [q.question, ...(q.type === "choice" ? q.options : [])]),
  ]);
  for (const text of texts) {
    for (const token of tokenize(text)) {
      if (token.type === "formula") katex.renderToString(token.text, { throwOnError: true, strict: "error" });
      else assert.ok(!token.text?.includes("$"), text);
    }
  }
});

test("Lektionen werden kopiert und korrigiert, aber nie über Änderungen des Nutzers", () => {
  assert.equal(lessonAction("neu", null, undefined), "create");
  assert.equal(lessonAction("neu", null, "alt"), "keep"); // gelöscht
  assert.equal(lessonAction("neu", "alt", "alt"), "replace");
  assert.equal(lessonAction("neu", "geändert", "alt"), "keep");
  assert.equal(lessonAction("neu", "neu", undefined), "keep"); // schon synchronisiert
  assert.equal(lessonAction("neu", "fremd", undefined), "keep");
});
