import assert from "node:assert/strict";
import { test } from "node:test";
import type { Chapter } from "../src/format.ts";
import { buildLibrary, chaptersIn, countContent, findDuplicateChapter, findIdClash, folderAt, foldersIn, isExampleFolder, mediaPathsFor, resolveIdCollisions, topicOrigin, type StoredFile } from "../src/library.ts";

function chapter(topic: string, subtopic: string, name: string): Chapter {
  return {
    format: "lernapp-v1",
    topic,
    subtopic,
    chapter: name,
    cards: [{ id: `${topic}-${subtopic}-${name}`, front: "a", back: "b" }],
    quiz: [],
  };
}
const file = (c: Chapter, path = `${c.topic}/${c.chapter}.json`): StoredFile => [path, JSON.stringify(c)];

test("Ordner sind auf jeder Ebene gruppiert und natürlich sortiert", () => {
  const { chapters } = buildLibrary([
    file(chapter("Python", "Basis", "1")),
    file(chapter("Bash", "Dateien", "Kapitel 10")),
    file(chapter("Bash", "Dateien", "Kapitel 2")),
    file(chapter("Bash", "Prozesse", "Signale")),
  ]);
  const names = (path: string[]) => foldersIn(chapters, path).map((f) => f.name);
  assert.deepEqual(names([]), ["Bash", "Python"]);
  assert.deepEqual(names(["Bash"]), ["Dateien", "Prozesse"]);
  assert.deepEqual(names(["Bash", "Dateien"]), ["Kapitel 2", "Kapitel 10"]);
  assert.equal(foldersIn(chapters, [])[0].chapters.length, 3);
  assert.equal(chaptersIn(chapters, ["Bash", "Dateien"]).length, 2);
});

test("jeder Ordner zählt alles, was darunter liegt", () => {
  const { chapters } = buildLibrary([
    file(chapter("Bash", "Dateien", "1")),
    file(chapter("KI", "Basis", "1")),
    file(chapter("KI", "Basis", "2")),
  ]);
  assert.deepEqual(countContent(folderAt(chapters, ["Bash"])), ["1 Karte", "0 Quizfragen"]);
  assert.deepEqual(countContent(folderAt(chapters, ["KI"])), ["2 Karten", "0 Quizfragen"]);
});

test("ein Thema gilt nur als selbst erstellt, wenn alles darin selbst erstellt ist", () => {
  const imported = chapter("A", "B", "1");
  const own = { ...chapter("A", "B", "2"), cards: [{ id: "eigen-1", front: "a", back: "b" }] };
  const origin = (chapters: Chapter[], shipped: string[] = []) => topicOrigin(folderAt(chapters, ["A"]), new Set(shipped));
  assert.equal(origin([own]), "Selbst erstellt");
  assert.equal(origin([own, imported]), "Importiert");
  assert.equal(origin([imported], ["A-B-1"]), "Vorinstalliert");
  assert.equal(origin([own, imported], ["A-B-1"]), "Vorinstalliert");
});

test("Beispielthemen werden zuverlässig von anderen Themen unterschieden", () => {
  const example = { ...chapter("CODESYS-Guide", "IEC", "Basis"), cards: [{ id: "beispiel-codesys-001", front: "a", back: "b" }] };
  const otherShipped = { ...chapter("Mathe", "Basis", "1"), cards: [{ id: "mathe-001", front: "a", back: "b" }] };
  const own = { ...chapter("Eigene", "Basis", "1"), cards: [{ id: "eigen-1", front: "a", back: "b" }] };
  const shipped = new Set(["beispiel-codesys-001", "mathe-001"]);

  assert.equal(isExampleFolder(folderAt([example], ["CODESYS-Guide"]), shipped), true);
  assert.equal(isExampleFolder(folderAt([otherShipped], ["Mathe"]), shipped), false);
  assert.equal(isExampleFolder(folderAt([own], ["Eigene"]), shipped), false);
});

test("gleichnamige Unterthemen verschiedener Themen bleiben getrennt", () => {
  const { chapters } = buildLibrary([file(chapter("A", "Basis", "1")), file(chapter("B", "Basis", "1"))]);
  assert.equal(chaptersIn(chapters, ["A", "Basis"]).length, 1);
});

test("defekte Dateien werden gemeldet, der Rest wird geladen", () => {
  const library = buildLibrary([["a.json", "{"], ["b.json", null], file(chapter("A", "B", "C"))]);
  assert.equal(library.chapters.length, 1);
  assert.equal(library.problems.length, 2);
});

test("eine Datei mit BOM wird geladen", () => {
  const library = buildLibrary([["a.json", "﻿" + JSON.stringify(chapter("A", "B", "C"))]]);
  assert.deepEqual(library.problems, []);
});

test("dieselbe id in zwei Kapiteln wird erkannt", () => {
  const first = chapter("A", "B", "C");
  const second = { ...first, chapter: "D" };
  assert.match(findIdClash(second, [first])!, /A · B · C/);
  assert.equal(findIdClash(chapter("X", "Y", "Z"), [first]), null);
  const library = buildLibrary([file(first), file(second)]);
  assert.equal(library.chapters.length, 1);
  assert.equal(library.problems.length, 1);
});

test("Audios und Bilder finden ihren Platz über den Dateinamen", () => {
  const { chapters } = buildLibrary([["a", JSON.stringify({
    format: "lernapp-v1", topic: "A", subtopic: "B", chapter: "C",
    cards: [{ id: "1", front: "![x](bilder/netz/Plan.png)", back: "bilder/b/plan2.png `bilder/code.png`" }],
    quiz: [{ id: "2", type: "typing", question: "bilder/a/x.png und bilder/b/x.png", answer: "1" }],
    audio: "audio/a/Übung.mp3",
  })]]);
  assert.deepEqual(mediaPathsFor("plan.png", chapters), ["bilder/netz/Plan.png"]);
  assert.deepEqual(mediaPathsFor("U\u0308bung.mp3", chapters), ["audio/a/Übung.mp3"]);
  assert.equal(mediaPathsFor("x.png", chapters).length, 2);
  assert.deepEqual(mediaPathsFor("code.png", chapters), []);
});

test("resolveIdCollisions vergibt bei KI-ID-Kollisionen mit anderen Kapiteln neue IDs und lässt bestehende Kapitel unangetastet", () => {
  const existing: Chapter = {
    format: "lernapp-v1",
    topic: "Netzwerke",
    subtopic: "Basis",
    chapter: "TCP",
    cards: [{ id: "net-001", front: "TCP?", back: "Verbindungsorientiert" }],
    quiz: [{ id: "net-q001", type: "typing", question: "Port HTTP?", answer: "80" }],
  };
  const incoming: Chapter = {
    format: "lernapp-v1",
    topic: "Netzwerke",
    subtopic: "Basis",
    chapter: "UDP",
    cards: [
      { id: "net-001", front: "UDP?", back: "Verbindungslos" },
      { id: "net-002", front: "Eindeutig?", back: "Ja" },
    ],
    quiz: [{ id: "net-q001", type: "typing", question: "Port DNS?", answer: "53" }],
  };

  const resolved = resolveIdCollisions(incoming, [existing]);
  assert.equal(resolved.renamedCount, 2);
  assert.equal(findIdClash(resolved.chapter, [existing]), null);
  // Bestehendes Kapitel und dessen IDs bleiben vollständig unverändert
  assert.equal(existing.cards[0].id, "net-001");
  assert.equal(existing.quiz[0].id, "net-q001");
  // Nicht kollidierende ID bleibt gleich
  assert.equal(resolved.chapter.cards[1].id, "net-002");
  // Kollidierende IDs bekamen eindeutige neue IDs und stehen in idMap
  assert.notEqual(resolved.chapter.cards[0].id, "net-001");
  assert.equal(resolved.idMap.get("net-001"), resolved.chapter.cards[0].id);
  assert.equal(resolved.idMap.get("net-q001"), resolved.chapter.quiz[0].id);

  // Ohne Kollision wird exakt dasselbe Objekt unverändert zurückgegeben
  const clean = resolveIdCollisions(resolved.chapter, [existing]);
  assert.equal(clean.renamedCount, 0);
  assert.equal(clean.chapter, resolved.chapter);
});

test("findDuplicateChapter erkennt dieselbe Datei in einem anderen Ordner, aber nicht partielle ID-Kollisionen", () => {
  const original: Chapter = {
    format: "lernapp-v1",
    topic: "CODESYS",
    subtopic: "Grundlagen",
    chapter: "Einstieg",
    cards: [
      { id: "c-001", front: "F1", back: "A1" },
      { id: "c-002", front: "F2", back: "A2" },
    ],
    quiz: [{ id: "c-q001", type: "typing", question: "Q1", answer: "1" }],
  };

  // Dieselbe Datei in einem anderen Ordner: alle IDs sind schon in `original`
  const sameInOtherFolder: Chapter = { ...original, topic: "Schule", subtopic: "SPS" };
  assert.equal(findDuplicateChapter(sameInOtherFolder, [original]), original);

  // Neue KI-Datei mit nur teilweise kollidierenden IDs -> kein Duplikat (wird automatisch umbenannt)
  const partialOverlap: Chapter = {
    ...sameInOtherFolder,
    cards: [
      { id: "c-001", front: "Neu 1", back: "A1" },
      { id: "c-999", front: "Neu 2", back: "A2" },
    ],
    quiz: [],
  };
  assert.equal(findDuplicateChapter(partialOverlap, [original]), null);

  // Kollisionen aus zwei *verschiedenen* Kapiteln -> kein Duplikat eines einzelnen Kapitels
  const otherChapter: Chapter = {
    format: "lernapp-v1",
    topic: "Digitaltechnik",
    subtopic: "Basis",
    chapter: "Einstieg",
    cards: [{ id: "d-001", front: "Bit?", back: "0/1" }],
    quiz: [],
  };
  const mixedFromTwo: Chapter = {
    format: "lernapp-v1",
    topic: "Mix",
    subtopic: "Mix",
    chapter: "Neu",
    cards: [
      { id: "c-001", front: "Aus 1", back: "A" },
      { id: "d-001", front: "Aus 2", back: "B" },
    ],
    quiz: [],
  };
  assert.equal(findDuplicateChapter(mixedFromTwo, [original, otherChapter]), null);
});
