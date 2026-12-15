// Grössenlimits beim Import & Schutz gegen Zip-Bomben (Schritt 17).
// Alle Prüfungen liefern verständliche deutsche Fehlermeldungen statt Absturz oder Speicherüberlauf.

const MB = 1024 * 1024;

export const IMPORT_LIMITS = {
  /** Maximale Grösse einer komprimierten ZIP-Datei beim Import (250 MB). */
  maxZipBytes: 250 * MB,
  /** Maximale Anzahl Dateien in einem ZIP-Archiv. */
  maxZipFiles: 5000,
  /** Maximale entpackte Gesamtgrösse eines ZIP-Archivs (500 MB, Schutz vor Zip-Bomben). */
  maxZipUncompressedBytes: 500 * MB,
  /** Maximale Grösse einer Audiodatei (MP3/WAV, 100 MB). */
  maxAudioBytes: 100 * MB,
  /** Maximale Grösse von Fotos, PDFs und sonstigen Materialdateien (50 MB). */
  maxMaterialBytes: 50 * MB,
  /** Maximale Grösse einer einzelnen JSON-Lerndatei (5 MB). */
  maxChapterJsonBytes: 5 * MB,
  /** Maximale Grösse einer eingefügten KI-Antwort (2 MB). */
  maxAiPasteBytes: 2 * MB,
} as const;

export interface ZipLimitOverrides {
  maxZipBytes?: number;
  maxFiles?: number;
  maxUncompressedBytes?: number;
}

const AUDIO_EXT_RE = /\.(mp3|wav)$/i;

export function formatLimitMb(bytes: number): string {
  const mb = bytes / MB;
  return mb >= 10 ? `${Math.round(mb)} MB` : `${Number(mb.toFixed(1))} MB`;
}

/** Prüft eine Dateigrösse gegen ein Limit; gibt null zurück, wenn alles in Ordnung ist. */
export function checkFileSizeLimit(
  name: string,
  size: number,
  maxBytes: number,
  label = "Datei",
): string | null {
  if (size <= maxBytes) return null;
  return `«${name}» ist zu gross (${formatLimitMb(size)}). Für ${label} sind höchstens ${formatLimitMb(maxBytes)} erlaubt.`;
}

export const checkAudioFileLimit = (name: string, size: number) =>
  checkFileSizeLimit(name, size, IMPORT_LIMITS.maxAudioBytes, "Audiodateien");

export const checkChapterJsonLimit = (name: string, size: number) =>
  checkFileSizeLimit(name, size, IMPORT_LIMITS.maxChapterJsonBytes, "Lerndateien");

export const checkZipFileLimit = (name: string, size: number) =>
  checkFileSizeLimit(name, size, IMPORT_LIMITS.maxZipBytes, "ZIP-Archive");

export function checkMaterialFileLimit(name: string, size: number): string | null {
  if (AUDIO_EXT_RE.test(name)) return checkAudioFileLimit(name, size);
  return checkFileSizeLimit(name, size, IMPORT_LIMITS.maxMaterialBytes, "Fotos, PDFs und Dokumente");
}

export function checkTextSizeLimit(
  text: string,
  maxBytes: number,
  label: string,
): string | null {
  const size = new TextEncoder().encode(text).byteLength;
  if (size <= maxBytes) return null;
  return `${label} ist zu gross (${formatLimitMb(size)}). Erlaubt sind höchstens ${formatLimitMb(maxBytes)}.`;
}

const EOCD_SIG = 0x06054b50;
const CD_SIG = 0x02014b50;
const ZIP64_SENTINEL = 0xffffffff;

/**
 * Prüft ein ZIP-Archiv VOR dem Entpacken anhand des Central Directory auf Zip-Bomben
 * (Dateianzahl & deklarierte entpackte Gesamtgrösse). Gibt eine Fehlermeldung oder null zurück.
 */
export function inspectZipSafety(
  bytes: Uint8Array,
  overrides: ZipLimitOverrides = {},
): string | null {
  const maxZipBytes = overrides.maxZipBytes ?? IMPORT_LIMITS.maxZipBytes;
  const maxFiles = overrides.maxFiles ?? IMPORT_LIMITS.maxZipFiles;
  const maxUncompressed = overrides.maxUncompressedBytes ?? IMPORT_LIMITS.maxZipUncompressedBytes;

  if (bytes.byteLength > maxZipBytes) {
    return `Das ZIP-Archiv ist zu gross (${formatLimitMb(bytes.byteLength)}, erlaubt sind höchstens ${formatLimitMb(maxZipBytes)}).`;
  }
  if (bytes.byteLength < 22) {
    return null; // Kaputte/zu kurze Datei meldet anschliessend unzipSync sauber
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // End of Central Directory (EOCD) liegt in den letzten 22 + 65535 Bytes
  const minPos = Math.max(0, bytes.byteLength - 22 - 65535);
  let eocdPos = -1;
  for (let pos = bytes.byteLength - 22; pos >= minPos; pos--) {
    if (view.getUint32(pos, true) === EOCD_SIG) {
      eocdPos = pos;
      break;
    }
  }
  if (eocdPos === -1) return null;

  const declaredEntries = view.getUint16(eocdPos + 10, true);
  const cdSize = view.getUint32(eocdPos + 12, true);
  const cdOffset = view.getUint32(eocdPos + 16, true);

  if (declaredEntries === 0xffff || cdOffset === ZIP64_SENTINEL || cdSize === ZIP64_SENTINEL) {
    return `ZIP64-Archive über ${formatLimitMb(maxUncompressed)} werden nicht unterstützt.`;
  }
  if (declaredEntries > maxFiles) {
    return `Das ZIP-Archiv enthält zu viele Dateien (${declaredEntries}, erlaubt sind höchstens ${maxFiles}).`;
  }

  let cursor = cdOffset;
  let count = 0;
  let totalUncompressed = 0;
  const cdEnd = Math.min(bytes.byteLength, cdOffset + cdSize);

  while (cursor + 46 <= cdEnd && view.getUint32(cursor, true) === CD_SIG) {
    count++;
    if (count > maxFiles) {
      return `Das ZIP-Archiv enthält zu viele Dateien (erlaubt sind höchstens ${maxFiles}).`;
    }
    const uncompressed = view.getUint32(cursor + 24, true);
    if (uncompressed === ZIP64_SENTINEL) {
      return `Ein Eintrag im ZIP-Archiv ist zu gross (erlaubt sind insgesamt höchstens ${formatLimitMb(maxUncompressed)}).`;
    }
    totalUncompressed += uncompressed;
    if (totalUncompressed > maxUncompressed) {
      return `Das ZIP-Archiv wäre entpackt zu gross (über ${formatLimitMb(maxUncompressed)} erlaubt).`;
    }
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    cursor += 46 + nameLen + extraLen + commentLen;
  }

  return null;
}
