import assert from "node:assert/strict";
import test from "node:test";
import { strToU8, zipSync } from "fflate";
import { parseAiResponse } from "../src/ai-workflow.ts";
import { readBackupZip } from "../src/backup.ts";
import { extractImportZip } from "../src/export.ts";
import {
  checkAudioFileLimit,
  checkChapterJsonLimit,
  checkFileSizeLimit,
  checkMaterialFileLimit,
  checkZipFileLimit,
  IMPORT_LIMITS,
  inspectZipSafety,
} from "../src/limits.ts";

/**
 * Erzeugt eine winzige Zip-Bombe-Attrappe (~160 Bytes), deren Central-Directory-Header
 * eine entpackte Grösse über dem Produktionslimit (z. B. 600 MB) meldet.
 */
function makeFakeZipBomb(declaredUncompressedBytes: number): Uint8Array {
  const realZip = zipSync({ "inhalte/test.json": strToU8('{"format":"lernapp-v1"}') }, { level: 9 });
  const copy = new Uint8Array(realZip);
  const view = new DataView(copy.buffer, copy.byteOffset, copy.byteLength);
  // Central Directory Header Signature 0x02014b50 suchen und uncompressed size (Offset +24) patchen
  for (let i = 0; i <= copy.length - 46; i++) {
    if (view.getUint32(i, true) === 0x02014b50) {
      view.setUint32(i + 24, declaredUncompressedBytes >>> 0, true);
      break;
    }
  }
  return copy;
}

test("Grössenlimits prüfen Audio (100 MB), Fotos/PDF (50 MB), JSON (5 MB) und ZIP (250 MB)", () => {
  assert.equal(checkAudioFileLimit("ton.mp3", 10 * 1024 * 1024), null);
  assert.match(checkAudioFileLimit("riesig.wav", 101 * 1024 * 1024) ?? "", /zu gross/i);

  assert.equal(checkMaterialFileLimit("skript.pdf", 49 * 1024 * 1024), null);
  assert.match(checkMaterialFileLimit("skript.pdf", 51 * 1024 * 1024) ?? "", /zu gross/i);
  assert.equal(checkMaterialFileLimit("podcast.mp3", 90 * 1024 * 1024), null);

  assert.equal(checkChapterJsonLimit("kapitel.json", 4 * 1024 * 1024), null);
  assert.match(checkChapterJsonLimit("kapitel.json", 6 * 1024 * 1024) ?? "", /zu gross/i);

  assert.equal(checkZipFileLimit("export.zip", 100 * 1024 * 1024), null);
  assert.match(checkZipFileLimit("export.zip", 260 * 1024 * 1024) ?? "", /zu gross/i);

  assert.equal(checkFileSizeLimit("ok.png", 1024, IMPORT_LIMITS.maxMaterialBytes, "Datei"), null);
});

test("Zip-Bombe-Attrappe (entpackte Grösse > 500 MB) wird vor dem Entpacken gestoppt", () => {
  const bomb = makeFakeZipBomb(600 * 1024 * 1024); // ~160 Bytes klein, meldet 600 MB entpackt
  assert.ok(bomb.byteLength < 1024);

  const issue = inspectZipSafety(bomb);
  assert.ok(issue && /zu gross|entpackt/i.test(issue), `Erwartet Grössenwarnung, bekam: ${issue}`);

  assert.throws(() => extractImportZip(bomb), /zu gross|entpackt/i);
  assert.throws(() => readBackupZip(bomb), /zu gross|entpackt/i);
});

test("ZIP mit hochkomprimierten Nullen oder zu vielen Dateien wird sauber abgelehnt", () => {
  // Echte kleine hochkomprimierte Zip-Bombe-Attrappe (2 MB Nullen -> ~2 KB ZIP) gegen strenges Testlimit
  const compressedZeros = zipSync({ "inhalte/bombe.json": new Uint8Array(2 * 1024 * 1024) }, { level: 9 });
  assert.ok(compressedZeros.byteLength < 10_000);
  assert.throws(
    () => extractImportZip(compressedZeros, { maxUncompressedBytes: 512 * 1024 }),
    /zu gross|entpackt/i,
  );

  // Zu viele Dateien im ZIP
  const manyEntries: Record<string, Uint8Array> = {};
  for (let i = 0; i < 12; i++) manyEntries[`inhalte/k${i}.json`] = strToU8("{}");
  const manyZip = zipSync(manyEntries);
  assert.throws(
    () => extractImportZip(manyZip, { maxFiles: 10 }),
    /zu viele Dateien/i,
  );
});

test("parseAiResponse lehnt eingefügte KI-Antworten über 2 MB verständlich ab", () => {
  const huge = "x".repeat(IMPORT_LIMITS.maxAiPasteBytes + 1024);
  const res = parseAiResponse(huge);
  assert.equal(res.ok, false);
  if (!res.ok) {
    assert.match(res.errors[0], /zu gross/i);
  }
});
