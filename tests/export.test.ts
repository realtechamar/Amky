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
  hasUserContentToExport,
  isExportReminderDue,
  shouldShowExportReminder,
} from "../src/export.ts";
import {
  emptyProgress,
  filterProgressForChapters,
  mergeImportedProgress,
  parseProgress,
  remapProgressIds,
  type Progress,
} from "../src/progress.ts";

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

test("Export -> Import ZIP Roundtrip überträgt FSRS-Lernfortschritt von Gerät A nach Gerät B ohne neuere Stände zu überschreiben", () => {
  const progressA: Progress = {
    cards: {
      "bash-001": {
        front: { dueAt: "2026-12-28T10:00:00.000Z", lastReviewAt: "2026-12-23T10:00:00.000Z", reps: 3 },
      },
      "bash-002": {
        front: { dueAt: "2026-12-25T10:00:00.000Z", lastReviewAt: "2026-12-22T10:00:00.000Z", reps: 1 },
      },
      "fremde-karte": {
        front: { dueAt: "2026-12-29T10:00:00.000Z", lastReviewAt: "2026-12-23T09:00:00.000Z", reps: 2 },
      },
    },
    days: {
      "2026-12-23": { cards: { correct: 4, total: 5, seconds: 60 } },
    },
    resets: { cards: {} },
  };

  // Teil-Export filtert fremde Karten heraus
  const filtered = filterProgressForChapters(progressA, sampleChapters, true);
  assert.equal(filtered.cards["fremde-karte"], undefined);
  assert.ok(filtered.cards["bash-001"]);
  assert.ok(filtered.cards["bash-002"]);

  const zip = buildExportZip(sampleChapters, {}, filtered);
  const extracted = extractImportZip(zip);
  assert.equal(extracted.chapters.length, 1);
  assert.equal(extracted.progress.length, 1);

  const importedProgress = parseProgress(extracted.progress[0].json);
  assert.ok(importedProgress);

  // Gerät B ist frisch (leer): nach Import hat B exakt den Lernstand von A
  const onFreshB = mergeImportedProgress(emptyProgress(), [importedProgress]);
  assert.equal(onFreshB.updatedCards, 2);
  assert.equal(onFreshB.keptNewerCards, 0);
  assert.deepEqual(onFreshB.merged.cards["bash-001"], progressA.cards["bash-001"]);
  assert.deepEqual(onFreshB.merged.cards["bash-002"], progressA.cards["bash-002"]);
  assert.deepEqual(onFreshB.merged.days, progressA.days);

  // Erneuter Import derselben Datei ist idempotent (Tage verdoppeln sich nicht!)
  const reimported = mergeImportedProgress(onFreshB.merged, [importedProgress]);
  assert.equal(reimported.updatedCards, 0);
  assert.deepEqual(reimported.merged.days, progressA.days);

  // Gerät B hat bash-002 bereits NEUER gelernt: der neuere Stand bleibt erhalten!
  const newerOnB: Progress = {
    cards: {
      "bash-002": {
        front: { dueAt: "2027-01-10T10:00:00.000Z", lastReviewAt: "2026-12-24T12:00:00.000Z", reps: 5 },
      },
    },
    days: {
      "2026-12-23": { cards: { correct: 1, total: 2, seconds: 20 } },
    },
    resets: { cards: {} },
  };
  const mergedB = mergeImportedProgress(newerOnB, [importedProgress]);
  assert.equal(mergedB.updatedCards, 1); // nur bash-001 wurde übernommen
  assert.equal(mergedB.keptNewerCards, 1); // neueres bash-002 von B wurde behalten
  assert.deepEqual(mergedB.merged.cards["bash-001"], progressA.cards["bash-001"]);
  assert.deepEqual(mergedB.merged.cards["bash-002"], newerOnB.cards["bash-002"]);
  assert.equal(mergedB.merged.days["2026-12-23"]?.cards?.correct, 4);
});

test("remapProgressIds überträgt umbenannte Karten-IDs sauber auf den importierten Fortschritt", () => {
  const prog: Progress = {
    cards: {
      "net-001": { front: { dueAt: "2026-12-28T10:00:00.000Z", lastReviewAt: "2026-12-23T10:00:00.000Z" } },
    },
    days: {},
    resets: { cards: { "net-001": "2026-12-20T10:00:00.000Z" } },
  };
  const remapped = remapProgressIds(prog, new Map([["net-001", "net-001-2"]]));
  assert.equal(remapped.cards["net-001"], undefined);
  assert.ok(remapped.cards["net-001-2"]);
  assert.equal(remapped.resets.cards["net-001-2"], "2026-12-20T10:00:00.000Z");
});

test("Export-Hinweis erscheint erst, wenn eigene Themen importiert/erstellt oder Karten gelernt wurden", () => {
  const preinstalledIds = new Set(["bash-001", "bash-002", "bash-q001"]);
  const now = new Date("2026-12-23T12:00:00.000Z");

  // Nur unberührte vorinstallierte Themen, kein Lernstand -> kein Hinweis
  assert.equal(hasUserContentToExport(sampleChapters, preinstalledIds, emptyProgress()), false);
  assert.equal(
    shouldShowExportReminder({
      chapters: sampleChapters,
      lessonIds: preinstalledIds,
      progress: emptyProgress(),
      lastExportIso: null,
      now,
    }),
    false,
  );

  // Sobald 1 Karte gelernt wurde -> Hinweis erscheint
  const learned: Progress = {
    cards: {
      "bash-001": { front: { dueAt: "2026-12-24T12:00:00.000Z", lastReviewAt: "2026-12-23T12:00:00.000Z" } },
    },
    days: {},
    resets: { cards: {} },
  };
  assert.equal(hasUserContentToExport(sampleChapters, preinstalledIds, learned), true);
  assert.equal(
    shouldShowExportReminder({
      chapters: sampleChapters,
      lessonIds: preinstalledIds,
      progress: learned,
      lastExportIso: null,
      now,
    }),
    true,
  );

  // Sobald ein eigenes/importiertes Thema existiert (ID nicht in lessonIds) -> Hinweis erscheint
  const ownChapter: Chapter = {
    format: "lernapp-v1",
    topic: "Eigenes Thema",
    subtopic: "Basis",
    chapter: "Kapitel 1",
    cards: [{ id: "eigen-001", front: "Frage", back: "Antwort" }],
    quiz: [],
  };
  assert.equal(
    shouldShowExportReminder({
      chapters: [...sampleChapters, ownChapter],
      lessonIds: preinstalledIds,
      progress: emptyProgress(),
      lastExportIso: null,
      now,
    }),
    true,
  );

  // Nach frischem Export oder «Später erinnern» -> ausgeblendet
  assert.equal(
    shouldShowExportReminder({
      chapters: [...sampleChapters, ownChapter],
      lessonIds: preinstalledIds,
      progress: learned,
      lastExportIso: "2026-12-22T12:00:00.000Z",
      now,
    }),
    false,
  );
  assert.equal(
    shouldShowExportReminder({
      chapters: [...sampleChapters, ownChapter],
      lessonIds: preinstalledIds,
      progress: learned,
      lastExportIso: null,
      dismissed: true,
      now,
    }),
    false,
  );
});
