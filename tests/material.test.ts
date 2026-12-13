import assert from "node:assert/strict";
import test from "node:test";
import { buildLibrary, foldersIn } from "../src/library.ts";
import {
  isAllowedMaterialFile,
  isSafeUrl,
  isValidMaterialFilePath,
  MATERIAL_FORMAT,
  materialsAt,
  materialsUnder,
  newMaterialFilePath,
  parseMaterial,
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
