import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareLessons } from "../src/lesson-prepare.ts";
import { lessonAction } from "../src/lessons.ts";

const lesson = (subtopic: string, chapter: string, extra: object = {}) => JSON.stringify({
  format: "lernapp-v1", topic: "Digital", subtopic, chapter,
  cards: [{ id: `${subtopic}-${chapter}`, front: "a", back: "b" }], quiz: [], ...extra,
});

test("eine MP3 mit demselben Namen gehört zur Lerndatei daneben", () => {
  const { lessons, errors, warnings } = prepareLessons({
    "l/Gatter.json": "\uFEFF" + lesson("Gatter", "Eins"),
    "l/codes/eins.json": lesson("Codes", "Eins"),
  }, ["l/gatter.MP3", "l/codes/eins.mp3"]);
  assert.deepEqual([errors, warnings], [[], []]);
  assert.deepEqual(lessons.map(({ media }) => media), [
    [["l/gatter.MP3", "audio/Digital/Gatter/gatter.MP3"]],
    [["l/codes/eins.mp3", "audio/Digital/Codes/eins.mp3"]],
  ]);
  assert.equal(JSON.parse(lessons[0].json).audio, "audio/Digital/Gatter/gatter.MP3");
});

test("Pfade in der Lerndatei finden ihre Datei, auch Bilder", () => {
  const json = lesson("Gatter", "Eins", {
    audio: "audio/digital/ton.mp3",
    quiz: [{ id: "q", type: "typing", question: "![](bilder/a/plan.png)", answer: "1" }],
  });
  const { lessons, errors } = prepareLessons({ "l/x.json": json }, ["l/medien/ton.mp3", "l/Plan.png"]);
  assert.deepEqual(errors, []);
  assert.equal(lessons[0].json, json);
  assert.deepEqual(lessons[0].media, [["l/medien/ton.mp3", "audio/digital/ton.mp3"], ["l/Plan.png", "bilder/a/plan.png"]]);
});

test("Fehler im Ordner werden genannt, ein fehlendes Audio ist nur ein Hinweis", () => {
  const errorsOf = (files: Record<string, string>, media: string[] = []) => prepareLessons(files, media).errors.join("\n");
  assert.match(errorsOf({ "l/x.json": "{" }), /l\/x\.json: Die Datei ist kein gültiges JSON/);
  assert.match(errorsOf({ "l/a.json": lesson("G", "1"), "l/b.json": lesson("g", "1") }), /doppelt/);
  assert.match(errorsOf({ "l/a.json": lesson("G", "1"), "l/b.json": lesson("G", "2", { cards: [{ id: "G-1", front: "a", back: "b" }] }) }), /id „G-1“/);
  assert.match(errorsOf({}, ["l/allein.mp3"]), /allein\.mp3: Keine Lerndatei/);
  const audio = { audio: "audio/t.mp3" };
  assert.match(errorsOf({ "l/a.json": lesson("G", "1", audio) }, ["l/x/t.mp3", "l/y/t.mp3"]), /mehrmals/);
  assert.match(errorsOf({ "l/x/a.json": lesson("G", "1", audio), "l/y/a.json": lesson("G", "2", audio) }, ["l/x/t.mp3", "l/y/t.mp3"]), /andere Datei/);
  const missing = prepareLessons({ "l/a.json": lesson("G", "1", audio) }, []);
  assert.deepEqual(missing.errors, []);
  assert.match(missing.warnings[0], /t\.mp3“ fehlt/);
});

test("Lerndateien werden kopiert und korrigiert, aber nie über Änderungen des Nutzers", () => {
  assert.equal(lessonAction("neu", null, undefined), "create");
  assert.equal(lessonAction("neu", null, "alt"), "keep"); // gelöscht
  assert.equal(lessonAction("neu", "alt", "alt"), "replace");
  assert.equal(lessonAction("neu", "geändert", "alt"), "keep");
  assert.equal(lessonAction("neu", "neu", undefined), "keep"); // schon synchronisiert
  assert.equal(lessonAction("neu", "fremd", undefined), "keep");
});
