import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import katex from "katex";
import { parseChapter } from "../src/format.ts";
import { findIdClash } from "../src/library.ts";
import { prepareLessons } from "../src/lesson-prepare.ts";
import { lessonAction } from "../src/lessons.ts";
import { tokenize } from "../src/text.ts";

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

test("vorinstallierte Beispielthemen in lerninhalte/ sind gültig, konfliktfrei und haben gültiges KaTeX", () => {
  const NOTICE =
    "Dieses Thema ist als Beispiel vorinstalliert. Du kannst es löschen, wenn du willst. / This is preinstalled as an example, you can delete it if you want.";
  const files = Object.fromEntries(
    readdirSync("lerninhalte")
      .filter((name) => name.endsWith(".json"))
      .map((name) => [`lerninhalte/${name}`, readFileSync(`lerninhalte/${name}`, "utf8")]),
  );
  const { lessons, errors, warnings } = prepareLessons(files, []);
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);

  const topics = lessons.map((l) => l.chapter.topic).sort();
  assert.deepEqual(topics, ["Algebra-Regeln", "CODESYS-Guide", "Linux-Bash-Guide"]);

  // Keine ID-Kollision mit testdaten/
  const sampleChapters = readdirSync("testdaten")
    .filter((name) => name.endsWith(".json"))
    .map((name) => parseChapter(readFileSync(`testdaten/${name}`, "utf8")))
    .flatMap((res) => (res.ok ? [res.chapter] : []));

  for (const { chapter } of lessons) {
    assert.ok(chapter.cards.length >= 15, `${chapter.topic}: erwartet >= 15 Karten`);
    assert.equal(chapter.quiz.length, 8, `${chapter.topic}: erwartet 8 Quizfragen`);
    assert.ok((chapter.typing?.length ?? 0) >= 8, `${chapter.topic}: erwartet Tippen-Liste`);
    assert.equal(chapter.cards[0].back, NOTICE, `${chapter.topic}: Hinweis auf erster Karte fehlt`);
    assert.equal(findIdClash(chapter, sampleChapters), null, `${chapter.topic}: ID-Konflikt mit testdaten/`);
  }

  // Alle KaTeX-Formeln in Algebra-Regeln ohne Fehler kompilierbar
  const algebra = lessons.find((l) => l.chapter.topic === "Algebra-Regeln")!.chapter;
  const algebraTexts = [
    ...algebra.cards.flatMap((c) => [c.front, c.back]),
    ...algebra.quiz.flatMap((q) => (q.type === "choice" ? [q.question, ...q.options] : [q.question])),
  ];
  let formulaCount = 0;
  for (const text of algebraTexts) {
    for (const token of tokenize(text)) {
      if (token.type === "formula") {
        formulaCount++;
        const html = katex.renderToString(token.text, { throwOnError: true });
        assert.ok(html.length > 0);
      }
    }
  }
  assert.ok(formulaCount >= 20, `Erwartet >= 20 KaTeX-Formeln in Algebra-Regeln, gefunden: ${formulaCount}`);
});

test("ein gelöschtes Beispielthema taucht beim nächsten Start nicht wieder auf", () => {
  const files = Object.fromEntries(
    readdirSync("lerninhalte")
      .filter((name) => name.endsWith(".json"))
      .map((name) => [`lerninhalte/${name}`, readFileSync(`lerninhalte/${name}`, "utf8")]),
  );
  const { lessons } = prepareLessons(files, []);

  // Erster Start: Alle 3 Beispielthemen werden neu angelegt und in known gemerkt.
  const known: Record<string, string> = {};
  const disk = new Map<string, string>();
  for (const lesson of lessons) {
    assert.equal(lessonAction(lesson.json, disk.get(lesson.path) ?? null, known[lesson.path]), "create");
    disk.set(lesson.path, lesson.json);
    known[lesson.path] = lesson.json;
  }
  assert.equal(disk.size, 3);

  // Nutzer löscht CODESYS-Guide
  const deleted = lessons.find((l) => l.chapter.topic === "CODESYS-Guide")!;
  disk.delete(deleted.path);

  // Nächster Start: Gelöschtes Beispielthema bleibt weg ("keep"), übrige bleiben unverändert.
  for (const lesson of lessons) {
    const saved = disk.get(lesson.path) ?? null;
    assert.equal(lessonAction(lesson.json, saved, known[lesson.path]), "keep");
  }
  assert.equal(disk.has(deleted.path), false);
  assert.equal(disk.size, 2);
});
