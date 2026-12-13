import assert from "node:assert/strict";
import test from "node:test";
import { buildLibrary, foldersIn } from "../src/library.ts";
import {
  DEFAULT_LIBRARY_FOLDERS,
  defaultLibraryFolder,
  inAppPreviewKind,
  isAllowedMaterialFile,
  isSafeUrl,
  isValidMaterialFilePath,
  libraryFolderOf,
  MATERIAL_FOLDER_FORMAT,
  MATERIAL_FORMAT,
  materialsAt,
  materialsUnder,
  newMaterialFilePath,
  parseMaterial,
  parseMaterialFolder,
  relocateMaterials,
  unusedMaterialFiles,
  type MaterialItem,
} from "../src/material.ts";

test("isSafeUrl erlaubt nur http und https", () => {
  assert.equal(isSafeUrl("https://www.youtube.com/watch?v=abc"), true);
  assert.equal(isSafeUrl("http://localhost:8080/docs"), true);
  assert.equal(isSafeUrl("javascript:alert(1)"), false);
  assert.equal(isSafeUrl("file:///C:/Windows/cmd.exe"), false);
  assert.equal(isSafeUrl("ftp://example.com/a.pdf"), false);
  assert.equal(isSafeUrl("not a url"), false);
});

test("isAllowedMaterialFile blockiert Programme und Skripte", () => {
  assert.equal(isAllowedMaterialFile("Skript.pdf"), true);
  assert.equal(isAllowedMaterialFile("Notizen.md"), true);
  assert.equal(isAllowedMaterialFile("Tabelle.xlsx"), true);
  assert.equal(isAllowedMaterialFile("Diagramm.png"), true);
  assert.equal(isAllowedMaterialFile("setup.exe"), false);
  assert.equal(isAllowedMaterialFile("start.bat"), false);
  assert.equal(isAllowedMaterialFile("script.ps1"), false);
  assert.equal(isAllowedMaterialFile("install.sh"), false);
  assert.equal(isAllowedMaterialFile("seite.html"), false);
  assert.equal(isAllowedMaterialFile("ohneEndung"), false);
});

test("newMaterialFilePath erzeugt gültige eindeutige Pfade in material/dateien/", () => {
  const path = newMaterialFilePath("Kapitel 1: Einführung.PDF", "1234abcd");
  assert.equal(path, "material/dateien/Kapitel-1-Einführung-1234abcd.pdf");
  assert.equal(isValidMaterialFilePath(path), true);
  assert.equal(isValidMaterialFilePath("material/dateien/../x.pdf"), false);
  assert.equal(isValidMaterialFilePath("material/dateien/bad.exe"), false);
});

test("parseMaterial prüft alle drei Typen und lehnt kaputte Dateien ab", () => {
  const linkJson = JSON.stringify({
    format: MATERIAL_FORMAT,
    id: "mat-1",
    path: ["Bash"],
    kind: "link",
    title: "Bash Tutorial",
    url: "https://example.com/bash",
    createdAt: "2026-12-13T10:00:00.000Z",
  });
  const link = parseMaterial(linkJson);
  assert.equal(link?.kind, "link");
  assert.equal(link?.title, "Bash Tutorial");

  const fileJson = JSON.stringify({
    format: MATERIAL_FORMAT,
    id: "mat-2",
    path: ["Bash", "Dateien"],
    kind: "file",
    title: "Spickzettel",
    file: "material/dateien/spick-12345678.pdf",
    fileName: "spick.pdf",
    createdAt: "2026-12-13T10:01:00.000Z",
  });
  assert.equal(parseMaterial(fileJson)?.kind, "file");

  const noteJson = JSON.stringify({
    format: MATERIAL_FORMAT,
    id: "mat-3",
    path: ["Bash"],
    kind: "note",
    title: "Quelle",
    text: "Linux Handbuch, Kapitel 4",
    createdAt: "2026-12-13T10:02:00.000Z",
  });
  assert.equal(parseMaterial(noteJson)?.kind, "note");

  // Gefährliche URL oder gefährliche Datei wird abgelehnt
  assert.equal(parseMaterial(linkJson.replace("https://example.com/bash", "javascript:void(0)")), null);
  assert.equal(parseMaterial(fileJson.replace(".pdf", ".exe")), null);
  assert.equal(parseMaterial("{kaputt"), null);
});

test("relocateMaterials und unusedMaterialFiles begleiten Umbenennen, Verschieben und Löschen", () => {
  const items: MaterialItem[] = [
    {
      format: MATERIAL_FORMAT,
      id: "m1",
      path: ["Bash"],
      kind: "file",
      title: "PDF",
      file: "material/dateien/a-1.pdf",
      fileName: "a.pdf",
      createdAt: "2026-12-13T10:00:00.000Z",
    },
    {
      format: MATERIAL_FORMAT,
      id: "m2",
      path: ["Bash", "Dateien"],
      kind: "note",
      title: "Notiz",
      text: "Wichtig",
      createdAt: "2026-12-13T10:00:00.000Z",
    },
    {
      format: MATERIAL_FORMAT,
      id: "m3",
      path: ["KI"],
      kind: "link",
      title: "Video",
      url: "https://youtube.com",
      createdAt: "2026-12-13T10:00:00.000Z",
    },
  ];

  assert.equal(materialsAt(items, ["Bash"]).length, 1);
  assert.equal(materialsUnder(items, ["Bash"]).length, 2);

  const renamed = relocateMaterials(items, ["Bash"], ["Shell"]);
  assert.deepEqual(renamed.map((item) => item.path), [["Shell"], ["Shell", "Dateien"]]);

  const movedSub = relocateMaterials(items, ["Bash", "Dateien"], ["Linux", "Dateien"]);
  assert.deepEqual(movedSub.map((item) => item.path), [["Linux", "Dateien"]]);

  assert.deepEqual(unusedMaterialFiles([items[0]], [items[1], items[2]]), ["material/dateien/a-1.pdf"]);
  assert.deepEqual(unusedMaterialFiles([items[0]], [items[0]]), []);
});

test("Ordner mit Material bleiben auch ohne Kapitel sichtbar", () => {
  const noteJson = JSON.stringify({
    format: MATERIAL_FORMAT,
    id: "m-only",
    path: ["Mathe", "Algebra"],
    kind: "note",
    title: "Formelsammlung",
    text: "S. 12–18",
    createdAt: "2026-12-13T10:00:00.000Z",
  });
  const library = buildLibrary([], [["m-only.json", noteJson]]);
  assert.equal(library.materials.length, 1);
  assert.deepEqual(foldersIn(library.chapters, [], library.materials).map((f) => f.name), ["Mathe"]);
  assert.deepEqual(foldersIn(library.chapters, ["Mathe"], library.materials).map((f) => f.name), ["Algebra"]);
});

test("Bibliothek sortiert bestehende und neue Einträge automatisch in die 4 Standardordner ein", () => {
  assert.deepEqual([...DEFAULT_LIBRARY_FOLDERS], ["YouTube-Links", "Dateien", "Audio", "Websites"]);
  assert.equal(
    defaultLibraryFolder({ kind: "link", url: "https://www.youtube.com/watch?v=123" }),
    "YouTube-Links",
  );
  assert.equal(
    defaultLibraryFolder({ kind: "link", url: "https://youtu.be/abc" }),
    "YouTube-Links",
  );
  assert.equal(
    defaultLibraryFolder({ kind: "link", url: "https://ss64.com/bash/" }),
    "Websites",
  );
  assert.equal(
    defaultLibraryFolder({ kind: "file", fileName: "Vortrag.mp3", file: "material/dateien/v-1.mp3" }),
    "Audio",
  );
  assert.equal(
    defaultLibraryFolder({ kind: "file", fileName: "Aufnahme.WAV", file: "material/dateien/a-1.wav" }),
    "Audio",
  );
  assert.equal(
    defaultLibraryFolder({ kind: "file", fileName: "Skript.pdf", file: "material/dateien/s-1.pdf" }),
    "Dateien",
  );
  assert.equal(defaultLibraryFolder({ kind: "note" }), "Dateien");

  const moved: MaterialItem = {
    format: MATERIAL_FORMAT,
    id: "m-moved",
    path: [],
    folder: "Prüfung",
    kind: "note",
    title: "Checkliste",
    text: "Alles wiederholen",
    createdAt: "2026-12-13T10:00:00.000Z",
  };
  assert.equal(libraryFolderOf(moved), "Prüfung");
  assert.equal(libraryFolderOf({ ...moved, folder: undefined }), "Dateien");
});

test("parseMaterial akzeptiert path: [] und optionales folder; parseMaterialFolder lädt eigene Ordner", () => {
  const standaloneJson = JSON.stringify({
    format: MATERIAL_FORMAT,
    id: "mat-lib-1",
    path: [],
    folder: "Prüfung",
    kind: "link",
    title: "Mathe-Video",
    url: "https://youtu.be/xyz",
    createdAt: "2026-12-13T10:00:00.000Z",
  });
  const parsed = parseMaterial(standaloneJson);
  assert.deepEqual(parsed?.path, []);
  assert.equal(parsed?.folder, "Prüfung");

  const folderJson = JSON.stringify({
    format: MATERIAL_FOLDER_FORMAT,
    id: "ordner-1",
    name: "Prüfung",
    createdAt: "2026-12-13T10:00:00.000Z",
  });
  const folder = parseMaterialFolder(folderJson);
  assert.equal(folder?.name, "Prüfung");
  assert.equal(parseMaterialFolder('{"format":"amky-ordner-v1","id":"o","name":""}'), null);

  const lib = buildLibrary([], [
    ["mat-lib-1.json", standaloneJson],
    ["ordner-1.json", folderJson],
  ]);
  assert.equal(lib.materials.length, 1);
  assert.equal(lib.materialFolders.length, 1);
  assert.equal(lib.problems.length, 0);
  // Standalone-Einträge mit path: [] erzeugen kein leeres Thema
  assert.equal(foldersIn(lib.chapters, [], lib.materials).length, 0);
});

test("inAppPreviewKind unterscheidet PDF, Foto, Audio, Notiz und externe Dateien/Links", () => {
  const base = { format: MATERIAL_FORMAT, id: "x", path: [], title: "T", createdAt: "2026-12-13T10:00:00.000Z" };
  assert.equal(inAppPreviewKind({ ...base, kind: "note", text: "hi" }), "note");
  assert.equal(inAppPreviewKind({ ...base, kind: "link", url: "https://example.com" }), "external");
  assert.equal(inAppPreviewKind({ ...base, kind: "file", fileName: "a.pdf", file: "material/dateien/a-1.pdf" }), "pdf");
  assert.equal(inAppPreviewKind({ ...base, kind: "file", fileName: "a.jpg", file: "material/dateien/a-1.jpg" }), "image");
  assert.equal(inAppPreviewKind({ ...base, kind: "file", fileName: "a.mp3", file: "material/dateien/a-1.mp3" }), "audio");
  assert.equal(inAppPreviewKind({ ...base, kind: "file", fileName: "a.docx", file: "material/dateien/a-1.docx" }), "external");
});
