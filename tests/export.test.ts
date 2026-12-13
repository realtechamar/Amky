import assert from "node:assert/strict";
import test from "node:test";
import { strToU8, zipSync } from "fflate";
import { parseChapter, type Chapter } from "../src/format.ts";
import {
  buildExportZip,
  exportAnkiCsv,
  exportFilename,
  extractImportZip,
  formatLastExport,
  isExportReminderDue,
} from "../src/export.ts";

const sampleChapters: Chapter[] = [
  {
    format: "lernapp-v1",
    topic: "Bash",
    subtopic: "Dateien",
    chapter: "Grundbefehle",
    cards: [
      { id: "bash-001", front: "Dateien auflisten?", back: "`ls`" },
      { id: "bash-002", front: 'Was macht "mv"; und wann?', back: "Verschiebt\noder benennt um" },
    ],
    quiz: [
      { id: "bash-q001", type: "typing", question: "Aktuelles Verzeichnis?", answer: "pwd" },
    ],
    audio: "audio/bash/grundbefehle.mp3",
  },
];

test("exportAnkiCsv nutzt Semikolon, UTF-8 und setzt Sonderfelder sauber in Anführungszeichen", () => {
  const csv = exportAnkiCsv(sampleChapters);
  assert.equal(
    csv,
    'Dateien auflisten?;`ls`\n"Was macht ""mv""; und wann?";"Verschiebt\noder benennt um"',
  );
});

test("Export -> Import ZIP Roundtrip liefert exakt dieselben Karten, Quizfragen und optional Audio", () => {
  const audioBytes = new Uint8Array([1, 2, 3, 4, 5]);
  const zip = buildExportZip(sampleChapters, { "audio/bash/grundbefehle.mp3": audioBytes });

  const imported = extractImportZip(zip);
  assert.equal(imported.chapters.length, 1);
  assert.equal(imported.media.length, 1);
  assert.equal(imported.media[0].path, "audio/bash/grundbefehle.mp3");
  assert.deepEqual(imported.media[0].bytes, audioBytes);

  const parsed = parseChapter(imported.chapters[0].json);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.deepEqual(parsed.chapter.cards, sampleChapters[0].cards);
    assert.deepEqual(parsed.chapter.quiz, sampleChapters[0].quiz);
    assert.equal(parsed.chapter.audio, sampleChapters[0].audio);
  }
});

test("buildExportZip ohne Medien lässt Audio weg und bleibt trotzdem importierbar", () => {
  const zip = buildExportZip(sampleChapters);
  const imported = extractImportZip(zip);
  assert.equal(imported.chapters.length, 1);
  assert.equal(imported.media.length, 0);
});

test("extractImportZip lehnt Pfad-Ausbrüche (Zip-Slip) ab und ignoriert __MACOSX", () => {
  const clean = zipSync({
    "__MACOSX/._a.json": strToU8("junk"),
    "inhalte/Bash/Dateien/Grundbefehle.json": strToU8(JSON.stringify(sampleChapters[0])),
  });
  assert.equal(extractImportZip(clean).chapters.length, 1);

  const evil = zipSync({ "../ausbruch.json": strToU8("{}") });
  assert.throws(() => extractImportZip(evil), /Ungültiger Pfad/);
});

test("exportFilename erzeugt sichere, datierte Dateinamen", () => {
  const date = new Date(2026, 11, 13);
  assert.equal(exportFilename("Bash / Dateien", "zip", date), "amky-bash-dateien-2026-12-13.zip");
  assert.equal(exportFilename("Alle Themen", "csv", date), "amky-alle-themen-2026-12-13.csv");
});

test("isExportReminderDue meldet nach mehr als 7 Tagen ohne Export", () => {
  const now = new Date("2026-12-20T12:00:00.000Z");
  assert.equal(isExportReminderDue(null, now), true);
  assert.equal(isExportReminderDue("2026-12-15T12:00:00.000Z", now), false);
  assert.equal(isExportReminderDue("2026-12-12T11:59:00.000Z", now), true);
  assert.equal(formatLastExport(null), "Noch nie exportiert");
  assert.equal(formatLastExport("2026-12-13T15:30:00.000Z").includes("13.12.2026"), true);
});
