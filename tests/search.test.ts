import assert from "node:assert/strict";
import test from "node:test";
import type { Chapter } from "../src/format.ts";
import type { Library } from "../src/library.ts";
import { searchLibrary } from "../src/search.ts";

const chapters: Chapter[] = [
  {
    format: "lernapp-v1",
    topic: "Bash",
    subtopic: "Dateien",
    chapter: "Grundbefehle",
    cards: [
      { id: "b1", front: "Welcher Befehl listet Dateien auf?", back: "ls -la" },
      { id: "b2", front: "Aktuelles Verzeichnis anzeigen", back: "pwd" },
    ],
    quiz: [],
  },
  {
    format: "lernapp-v1",
    topic: "Mathematik",
    subtopic: "Analysis",
    chapter: "Grenzwerte",
    cards: [
      { id: "m1", front: "Was ist ein Grenzwert?", back: "Limes einer Folge" },
    ],
    quiz: [],
  },
];

const library: Library = {
  chapters,
  paths: new Map(),
  materials: [
    {
      format: "amky-material-v1",
      id: "mat-1",
      kind: "link",
      title: "SS64 Bash Referenz",
      path: ["Bash", "Dateien"],
      createdAt: "2026-12-10T10:00:00Z",
      url: "https://ss64.com/bash/",
    },
  ],
  materialFolders: [],
  problems: [],
};

test("searchLibrary findet Themen, Unterthemen, Kapitel, Karten und Material", () => {
  const bash = searchLibrary(library, "bash");
  assert.equal(bash.folders.some((f) => f.path.join("/") === "Bash"), true);
  assert.equal(bash.materials.length, 1);
  assert.equal(bash.materials[0].title, "SS64 Bash Referenz");

  const card = searchLibrary(library, "pwd");
  assert.equal(card.cards.length, 1);
  assert.equal(card.cards[0].card.id, "b2");
  assert.deepEqual(card.cards[0].path, ["Bash", "Dateien", "Grundbefehle"]);

  const subtopic = searchLibrary(library, "analysis");
  assert.equal(subtopic.folders.some((f) => f.path.join("/") === "Mathematik/Analysis"), true);
});

test("searchLibrary liefert bei leerer Eingabe keine Treffer und ist gross-/kleinschreibungsunabhängig", () => {
  const empty = searchLibrary(library, "   ");
  assert.equal(empty.folders.length, 0);
  assert.equal(empty.cards.length, 0);
  assert.equal(empty.materials.length, 0);

  const mixed = searchLibrary(library, "LIMES");
  assert.equal(mixed.cards.length, 1);
  assert.equal(mixed.cards[0].card.id, "m1");
});
