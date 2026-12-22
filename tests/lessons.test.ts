import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import katex from "katex";
import { parseChapter } from "../src/format.ts";
import { findIdClash, titles } from "../src/library.ts";
import { PREINSTALLED_FOLDER, prepareLessons, preparePreinstalled } from "../src/lesson-prepare.ts";
import { importPreinstalledOnce, lessonAction } from "../src/lessons.ts";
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

test("vorinstallierte Themen in src/vorinstalliert/ sind gültiges UTF-8 (ohne BOM), gültiges lernapp-v1, konfliktfrei und haben gültiges KaTeX", () => {
  const dir = "src/vorinstalliert";
  const names = readdirSync(dir).filter((name) => name.endsWith(".json")).sort();
  assert.deepEqual(names, [
    "codesys-grundlagen-einstieg.json",
    "digitaltechnik-grundlagen-einstieg.json",
    "mathematik-algebra-regeln.json",
  ]);

  const files: Record<string, string> = {};
  for (const name of names) {
    const buf = readFileSync(`${dir}/${name}`);
    // UTF-8 ohne BOM
    assert.ok(!(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf), `${name} darf kein UTF-8-BOM enthalten`);
    const text = buf.toString("utf8");
    const parsed = parseChapter(text);
    assert.equal(parsed.ok, true, `${name} fehlgeschlagen: ${parsed.ok ? "" : parsed.errors.join("; ")}`);
    files[`${dir}/${name}`] = text;
  }

  const { lessons, errors } = preparePreinstalled(files);
  assert.deepEqual(errors, []);
  assert.equal(lessons.length, 3);

  // Keine ID-Kollision mit testdaten/
  const sampleChapters = readdirSync("testdaten")
    .filter((name) => name.endsWith(".json"))
    .map((name) => parseChapter(readFileSync(`testdaten/${name}`, "utf8")))
    .flatMap((res) => (res.ok ? [res.chapter] : []));

  let formulaCount = 0;
  for (const { chapter } of lessons) {
    assert.equal(chapter.topic, PREINSTALLED_FOLDER);
    assert.equal(chapter.cards.length, 15, `${chapter.subtopic}: erwartet 15 Karten`);
    assert.equal(chapter.quiz.length, 10, `${chapter.subtopic}: erwartet 10 Quizfragen`);
    assert.equal(findIdClash(chapter, sampleChapters), null, `${chapter.subtopic}: ID-Konflikt mit testdaten/`);

    const texts = [
      ...chapter.cards.flatMap((c) => [c.front, c.back]),
      ...chapter.quiz.flatMap((q) => (q.type === "choice" ? [q.question, ...q.options] : [q.question])),
    ];
    for (const text of texts) {
      for (const token of tokenize(text)) {
        if (token.type === "formula") {
          formulaCount++;
          const html = katex.renderToString(token.text, { throwOnError: true });
          assert.ok(html.length > 0);
        }
      }
    }
  }
  assert.ok(formulaCount >= 20, `Erwartet >= 20 KaTeX-Formeln insgesamt, gefunden: ${formulaCount}`);
});

test("vorinstallierte Themen: erster Start importiert in Ordner Vorinstalliert, gelöschte kommen nicht zurück, bestehende Daten werden nie überschrieben", async () => {
  const dir = "src/vorinstalliert";
  const files = Object.fromEntries(
    readdirSync(dir)
      .filter((name) => name.endsWith(".json"))
      .map((name) => [`${dir}/${name}`, readFileSync(`${dir}/${name}`, "utf8")]),
  );

  // 1. Erster Start (leer, kein Merker): alle 3 in Ordner „Vorinstalliert“ importiert + Merker gesetzt.
  let marker = false;
  const saved = new Map<string, string>();
  const keyOf = (c: { topic: string; subtopic: string; chapter: string }) => titles(c).join("/");
  const makeStore = () => ({
    hasMarker: () => marker,
    setMarker: () => { marker = true; },
    existingChapters: async () => [...saved.values()].map((j) => {
      const r = parseChapter(j);
      assert.equal(r.ok, true);
      return r.chapter;
    }),
    loadChapter: async (c: { topic: string; subtopic: string; chapter: string }) => saved.get(keyOf(c)) ?? null,
    saveChapter: async (c: { topic: string; subtopic: string; chapter: string }, json: string, replace: boolean) => {
      assert.equal(replace, false, "Darf nie überschreiben");
      saved.set(keyOf(c), json);
    },
  });

  const first = await importPreinstalledOnce(files, makeStore());
  assert.deepEqual(first.errors, []);
  assert.equal(first.imported, 3);
  assert.equal(marker, true);
  assert.equal(saved.size, 3);
  for (const key of saved.keys()) {
    assert.ok(key.startsWith(`${PREINSTALLED_FOLDER}/`), `Erwartet Ordner Vorinstalliert, bekam: ${key}`);
  }

  // 2. Nutzer löscht alle vorinstallierten Themen -> nächster Start legt sie NICHT neu an.
  saved.clear();
  const second = await importPreinstalledOnce(files, makeStore());
  assert.equal(second.imported, 0);
  assert.equal(saved.size, 0);

  // 3. Nutzer hat bereits eigene Themen (kein Merker gesetzt) -> nichts importiert, nichts überschrieben, Merker gesetzt.
  marker = false;
  saved.clear();
  const ownJson = lesson("Eigenes", "Kapitel");
  const own = parseChapter(ownJson);
  assert.equal(own.ok, true);
  saved.set(keyOf(own.chapter), ownJson);

  const third = await importPreinstalledOnce(files, makeStore());
  assert.equal(third.imported, 0);
  assert.equal(marker, true);
  assert.equal(saved.size, 1);
  assert.equal(saved.get(keyOf(own.chapter)), ownJson);
});
