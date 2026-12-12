// Fortschritt lesen und ändern, für alle Lernmethoden gemeinsam
import {
  applyResets,
  emptyProgress,
  formatProgress,
  mergeProgress,
  mergeResets,
  parseProgress,
  resetAll,
  resetCards,
  type Progress,
} from "./progress.ts";
import { loadProgress, saveProgress } from "./storage.ts";

/** Änderungen laufen nacheinander, damit keine eine andere überschreibt. */
let queue: Promise<unknown> = Promise.resolve();

async function load(): Promise<{ own: Progress; others: Progress[]; warnings: string[] }> {
  const [json, files] = await loadProgress();
  const own = json === null ? emptyProgress() : parseProgress(json);
  // Nicht überschreiben: Vielleicht lässt sich die Datei noch retten.
  if (!own) throw "Die Fortschrittsdatei dieses Geräts ist beschädigt (Ordner „fortschritt“).";
  const others: Progress[] = [];
  const warnings: string[] = [];
  for (const [path, text] of files) {
    const other = text === null ? null : parseProgress(text);
    if (!other) warnings.push(`Fortschritt nicht lesbar: ${path}`);
    // Konfliktkopien von Syncthing enthalten dieselben Tage noch einmal.
    else others.push(path.includes(".sync-conflict-") ? { ...other, days: {} } : other);
  }
  return { own, others, warnings };
}

/**
 * Wartet auf laufende Änderungen. Auch Gerätename und Datenordner wechseln nur so,
 * sonst landet ein Stand aus der alten Datei in der neuen.
 */
export function afterUpdates<T>(action: () => Promise<T>): Promise<T> {
  const result = queue.then(action);
  queue = result.catch(() => {});
  return result;
}

/**
 * Ändert die Datei dieses Geräts. Schlägt fehl, wenn sie beschädigt oder nicht schreibbar ist.
 * Hat ein anderes Gerät inzwischen zurückgesetzt, übernimmt die eigene Datei das zuerst.
 */
function writeOwn(change: (own: Progress) => Progress): Promise<void> {
  return afterUpdates(async () => {
    const { own, others } = await load();
    const current = applyResets(own, mergeResets([own, ...others]));
    await saveProgress(formatProgress(change(current)));
  });
}

export const updateProgress = (change: (own: Progress) => void): Promise<void> =>
  writeOwn((own) => {
    change(own);
    return own;
  });

/** Setzt diese Karten auf allen Geräten auf neu. */
export const resetCardProgress = (ids: string[]): Promise<void> =>
  writeOwn((own) => resetCards(own, ids, new Date()));

/** Setzt Karten und Statistik auf allen Geräten zurück. */
export const resetAllProgress = (): Promise<void> => writeOwn(() => resetAll(new Date()));

/** Fortschritt aller Geräte zusammen. */
export async function readProgress(): Promise<{ progress: Progress; warnings: string[] }> {
  await queue;
  const { own, others, warnings } = await load();
  return { progress: mergeProgress([own, ...others]), warnings };
}
