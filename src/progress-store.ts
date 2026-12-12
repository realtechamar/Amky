// Fortschritt lesen und ändern, für alle Lernmethoden gemeinsam
import { formatProgress, mergeProgress, parseProgress, type Progress } from "./progress.ts";
import { loadProgress, saveProgress, type StoredFile } from "./storage.ts";

/** Änderungen laufen nacheinander, damit keine eine andere überschreibt. */
let queue: Promise<unknown> = Promise.resolve();

async function load(): Promise<{ own: Progress; others: StoredFile[] }> {
  const [json, others] = await loadProgress();
  const own = json === null ? { cards: {}, days: {} } : parseProgress(json);
  // Nicht überschreiben: Vielleicht lässt sich die Datei noch retten.
  if (!own) throw "Die Fortschrittsdatei dieses Geräts ist beschädigt (Ordner „fortschritt“).";
  return { own, others };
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

/** Ändert die Datei dieses Geräts. Schlägt fehl, wenn sie beschädigt oder nicht schreibbar ist. */
export function updateProgress(change: (own: Progress) => void): Promise<void> {
  return afterUpdates(async () => {
    const { own } = await load();
    change(own);
    await saveProgress(formatProgress(own));
  });
}

/** Fortschritt aller Geräte zusammen. */
export async function readProgress(): Promise<{ progress: Progress; warnings: string[] }> {
  await queue;
  const { own, others } = await load();
  const all = [own];
  const warnings: string[] = [];
  for (const [path, json] of others) {
    const other = json === null ? null : parseProgress(json);
    if (!other) warnings.push(`Fortschritt nicht lesbar: ${path}`);
    // Konfliktkopien von Syncthing enthalten dieselben Tage noch einmal.
    else all.push(path.includes(".sync-conflict-") ? { ...other, days: {} } : other);
  }
  return { progress: mergeProgress(all), warnings };
}
