import assert from "node:assert/strict";
import test from "node:test";
import {
  attachChapterAudio,
  isValidAudioFile,
  newAudioPath,
  type AudioStorageAdapter,
} from "../src/audio-store.ts";
import type { Chapter } from "../src/format.ts";
import { buildLibrary, folderAt } from "../src/library.ts";

function makeChapter(overrides: Partial<Chapter> = {}): Chapter {
  return {
    format: "lernapp-v1",
    topic: "Informatik",
    subtopic: "Netzwerke",
    chapter: "Grundlagen",
    cards: [{ id: "k1", front: "HTTP", back: "Port 80" }],
    quiz: [],
    ...overrides,
  };
}

test("isValidAudioFile akzeptiert nur nicht-leere MP3- und WAV-Dateien", () => {
  assert.equal(isValidAudioFile("kapitel.mp3", 1024), true);
  assert.equal(isValidAudioFile("VOICE.WAV", 512), true);
  assert.equal(isValidAudioFile("leer.mp3", 0), false);
  assert.equal(isValidAudioFile("notiz.txt", 100), false);
  assert.equal(isValidAudioFile("bild.png", 400), false);
});

test("newAudioPath erzeugt sicheren Pfad unter audio/ mit richtiger Endung", () => {
  const path = newAudioPath({ topic: "C/C++: Basis", chapter: "Übung 1" }, "Aufnahme.WAV", () => "12345678-aaaa");
  assert.equal(path, "audio/C-C-Basis/Übung-1-12345678.wav");
});

test("attachChapterAudio: Kapitel ohne Audio -> hochladen -> Audio gespeichert & im Ordner spielbar", async () => {
  const chapter = makeChapter();
  const chapterPath = "Informatik/Netzwerke/Grundlagen.json";
  const storedChapters = new Map<string, string>([[chapterPath, JSON.stringify(chapter)]]);
  const storedMedia = new Map<string, Uint8Array>();

  const adapter: AudioStorageAdapter = {
    getLibrary: () => buildLibrary([...storedChapters.entries()]),
    reload: async () => {},
    saveMedia: async (path, blob) => {
      storedMedia.set(path, new Uint8Array(await blob.arrayBuffer()));
    },
    updateChapter: async (path, next) => {
      storedChapters.set(path, JSON.stringify(next));
    },
    deleteMedia: async (path) => {
      storedMedia.delete(path);
    },
  };

  const file = new File([new Uint8Array([1, 2, 3, 4])], "grundlagen.mp3", { type: "audio/mpeg" });
  const updated = await attachChapterAudio(adapter, chapterPath, chapter, file, () => "abcd1234");

  assert.equal(updated.audio, "audio/Informatik/Grundlagen-abcd1234.mp3");
  assert.ok(storedMedia.has(updated.audio!));

  const lib = adapter.getLibrary();
  const folder = folderAt(lib.chapters, ["Informatik", "Netzwerke", "Grundlagen"]);
  assert.equal(folder.chapters.filter((ch) => Boolean(ch.audio)).length, 1);
  assert.equal(folder.chapters[0].audio, updated.audio);
});

test("attachChapterAudio: Ersetzen löscht altes ungenutztes Audio und rollt bei Speicherfehler zurück", async () => {
  const oldAudio = "audio/Informatik/alt.mp3";
  const chapter = makeChapter({ audio: oldAudio });
  const chapterPath = "Informatik/Netzwerke/Grundlagen.json";
  const storedChapters = new Map<string, string>([[chapterPath, JSON.stringify(chapter)]]);
  const storedMedia = new Map<string, Uint8Array>([[oldAudio, new Uint8Array([9])]]);

  const adapter: AudioStorageAdapter = {
    getLibrary: () => buildLibrary([...storedChapters.entries()]),
    reload: async () => {},
    saveMedia: async (path, blob) => {
      storedMedia.set(path, new Uint8Array(await blob.arrayBuffer()));
    },
    updateChapter: async (path, next) => {
      storedChapters.set(path, JSON.stringify(next));
    },
    deleteMedia: async (path) => {
      storedMedia.delete(path);
    },
  };

  const file = new File([new Uint8Array([5, 6])], "neu.wav", { type: "audio/wav" });
  const updated = await attachChapterAudio(adapter, chapterPath, chapter, file, () => "99998888");
  assert.equal(updated.audio, "audio/Informatik/Grundlagen-99998888.wav");
  assert.equal(storedMedia.has(oldAudio), false);
  assert.equal(storedMedia.has(updated.audio!), true);

  // Fehler beim updateChapter muss die neu hochgeladene Mediendatei wieder entfernen
  const failingAdapter: AudioStorageAdapter = {
    ...adapter,
    updateChapter: async () => {
      throw new Error("Disk voll");
    },
  };
  await assert.rejects(
    () => attachChapterAudio(failingAdapter, chapterPath, updated, file, () => "deadbeef"),
    /Disk voll/,
  );
  assert.equal(storedMedia.has("audio/Informatik/Grundlagen-deadbeef.wav"), false);
});
