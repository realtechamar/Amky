import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseChapter } from "../src/format.ts";

const json = readFileSync(
  new URL("../testdaten/bash-dateien-grundbefehle.json", import.meta.url),
  "utf8",
);

/** Ändert eine Kopie der Testdatei und gibt die gemeldeten Fehler zurück. */
function errorsAfter(change: (data: any) => void): string[] {
  const data = JSON.parse(json);
  change(data);
  const result = parseChapter(JSON.stringify(data));
  return result.ok ? [] : result.errors;
}

test("Testdatei ist gültig (auch mit UTF-8-BOM)", () => {
  const result = parseChapter(`\uFEFF${json}`);
  assert.ok(result.ok);
  assert.equal(result.chapter.topic, "Bash");
  assert.equal(result.chapter.cards.length, 10);
  assert.equal(result.chapter.quiz.length, 5);
});

test("kaputtes JSON und fremdes Format werden abgelehnt", () => {
  assert.equal(parseChapter("{").ok, false);
  assert.equal(parseChapter("[]").ok, false);
  assert.equal(errorsAfter((d) => (d.format = "lernapp-v2")).length, 1);
});

test("doppelte id wird auch zwischen Karten und Quiz erkannt", () => {
  const errors = errorsAfter((d) => (d.quiz[0].id = d.cards[0].id));
  assert.equal(errors.length, 1);
  assert.match(errors[0], /doppelt/);
});

test("choice braucht genau 4 Optionen und gültige Indizes", () => {
  assert.equal(errorsAfter((d) => d.quiz[2].options.pop()).length, 1);
  for (const correct of [[], [4], [-1], [0, 0], ["0"]]) {
    assert.equal(errorsAfter((d) => (d.quiz[2].correct = correct)).length, 1);
  }
});

test("audio ist optional und zeigt auf eine MP3- oder WAV-Datei in audio/", () => {
  assert.equal(errorsAfter((d) => (d.audio = "audio/bash/grundbefehle.mp3")).length, 0);
  assert.equal(errorsAfter((d) => (d.audio = "audio/bash/grundbefehle.wav")).length, 0);
  for (const path of ["", null, 5, "x.mp3", "audio/x.ogg", "audio/../inhalte/x.mp3"]) {
    assert.equal(errorsAfter((d) => (d.audio = path)).length, 1, String(path));
  }
});

test("alle Fehler werden gesammelt", () => {
  const errors = errorsAfter((d) => {
    d.topic = "";
    d.cards[0].back = " ";
    d.quiz[0].type = "unbekannt";
  });
  assert.equal(errors.length, 3);
});

test("script ist optional, nicht-leer und höchstens 8000 Zeichen lang", () => {
  assert.equal(errorsAfter((d) => (d.script = "Heute lernen wir die wichtigsten Bash-Befehle.")).length, 0);
  assert.equal(errorsAfter((d) => (d.script = "a".repeat(8000))).length, 0);
  assert.equal(errorsAfter((d) => (d.script = "a".repeat(8001))).length, 1);
  for (const bad of ["", "   ", 42, null, []]) {
    assert.equal(errorsAfter((d) => (d.script = bad)).length, 1, String(bad));
  }
});

test("typing ist optional, eine Liste nicht-leerer Zeilen je höchstens 120 Zeichen", () => {
  assert.equal(
    errorsAfter((d) => (d.typing = ["ls = zeigt Dateien an", "cd = wechselt den Ordner"])).length,
    0,
  );
  assert.equal(errorsAfter((d) => (d.typing = [])).length, 0);
  assert.equal(errorsAfter((d) => (d.typing = ["x".repeat(120)])).length, 0);
  assert.equal(errorsAfter((d) => (d.typing = ["x".repeat(121)])).length, 1);
  for (const bad of ["kein array", 123, [""], ["   "], [42]]) {
    assert.equal(errorsAfter((d) => (d.typing = bad)).length, 1, JSON.stringify(bad));
  }
});
