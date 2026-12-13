import assert from "node:assert/strict";
import test from "node:test";
import { strToU8, zipSync } from "fflate";
import {
  BACKUP_KEEP_COUNT,
  backupsToDelete,
  createBackupZip,
  formatBackupDate,
  formatBackupName,
  isBackupFilename,
  readBackupZip,
  shouldRunDailyBackup,
} from "../src/backup.ts";

test("formatBackupName erzeugt amky-JJJJ-MM-TT-HHMM.zip in Ortszeit und weicht bei Kollision auf Sekunden aus", () => {
  const date = new Date(2026, 11, 13, 8, 5, 42);
  assert.equal(formatBackupName(date, []), "amky-2026-12-13-0805.zip");
  assert.equal(
    formatBackupName(date, ["amky-2026-12-13-0805.zip"]),
    "amky-2026-12-13-0805-42.zip",
  );
  assert.equal(
    formatBackupName(date, ["amky-2026-12-13-0805.zip", "amky-2026-12-13-0805-42.zip"]),
    "amky-2026-12-13-0805-43.zip",
  );
});

test("isBackupFilename erlaubt nur exakte Backup-Namen ohne Pfadbestandteile", () => {
  assert.equal(isBackupFilename("amky-2026-12-13-0805.zip"), true);
  assert.equal(isBackupFilename("amky-2026-12-13-0805-42.zip"), true);
  assert.equal(isBackupFilename("amky-privat.zip"), false);
  assert.equal(isBackupFilename("anderes-2026-12-13-0805.zip"), false);
  assert.equal(isBackupFilename("../amky-2026-12-13-0805.zip"), false);
  assert.equal(isBackupFilename("amky-2026-12-13-0805.zip.bak"), false);
});

test("shouldRunDailyBackup ist true ohne heutiges Backup und false sobald heute eines existiert", () => {
  const today = new Date(2026, 11, 13, 16, 30, 0);
  assert.equal(shouldRunDailyBackup([], today), true);
  assert.equal(shouldRunDailyBackup(["amky-2026-12-12-2359.zip"], today), true);
  assert.equal(shouldRunDailyBackup(["amky-2026-12-13-0700.zip"], today), false);
  assert.equal(shouldRunDailyBackup(["amky-2026-12-13-0700-15.zip"], today), false);
});

test("backupsToDelete behält genau die 14 neuesten Backups (15 -> 14) und ignoriert fremde Dateien", () => {
  assert.equal(BACKUP_KEEP_COUNT, 14);
  const fifteen = Array.from({ length: 15 }, (_, i) => {
    const day = String(i + 1).padStart(2, "0");
    return `amky-2026-12-${day}-0900.zip`;
  });
  const withForeign = ["wichtig.zip", ...fifteen, "notizen.txt"];

  assert.deepEqual(backupsToDelete(withForeign, 14), ["amky-2026-12-01-0900.zip"]);
  assert.deepEqual(backupsToDelete(fifteen.slice(1), 14), []);
});

test("formatBackupDate formatiert Backup-Namen lesbar auf Deutsch", () => {
  assert.equal(formatBackupDate("amky-2026-12-13-0805.zip"), "13.12.2026, 08:05");
  assert.equal(formatBackupDate("amky-2026-12-13-0805-42.zip"), "13.12.2026, 08:05:42");
});

test("createBackupZip packt nur inhalte/ und fortschritt/ und readBackupZip liest sie sicher aus", () => {
  const zipBytes = createBackupZip({
    "inhalte/Bash/Dateien/Grundbefehle.json": '{"format":"lernapp-v1"}',
    "fortschritt/PC-Windows.json": '{"format":"amky-fortschritt-v1"}',
    "audio/bash/ton.mp3": "darf-nicht-rein",
    "material/mat-1.json": "darf-nicht-rein",
    "inhalte/.stversions/alt.json": "darf-nicht-rein",
  });

  const restored = readBackupZip(zipBytes);
  assert.deepEqual(Object.keys(restored).sort(), [
    "fortschritt/PC-Windows.json",
    "inhalte/Bash/Dateien/Grundbefehle.json",
  ]);
  assert.equal(restored["inhalte/Bash/Dateien/Grundbefehle.json"], '{"format":"lernapp-v1"}');
  assert.equal(restored["fortschritt/PC-Windows.json"], '{"format":"amky-fortschritt-v1"}');
});

test("readBackupZip lehnt unsichere Pfade (Zip-Slip, fremde Ordner) ab", () => {
  const evilTraversal = zipSync({ "inhalte/../../evil.json": strToU8("{}") });
  assert.throws(() => readBackupZip(evilTraversal), /Ungültiger Eintrag/);

  const evilAudio = zipSync({ "audio/bash/ton.mp3": strToU8("x") });
  assert.throws(() => readBackupZip(evilAudio), /Ungültiger Eintrag/);
});
