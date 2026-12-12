// Kopiert die vorinstallierten Lektionen in den Datenordner
import { parseChapter } from "./format.ts";
import { buildLibrary, findIdClash, titles } from "./library.ts";
import { getDataDir, listChapters, loadChapter, saveChapter } from "./storage.ts";

/**
 * Was mit einer Lektion geschieht. `known` ist die Fassung, die dieses Gerät zuletzt kopiert hat:
 * Ist sie unverändert, darf eine korrigierte Fassung sie ersetzen. Gelöschtes kommt nicht zurück.
 */
export function lessonAction(
  shipped: string,
  saved: string | null,
  known: string | undefined,
): "create" | "replace" | "keep" {
  if (saved === null) return known === undefined ? "create" : "keep";
  return saved !== shipped && saved === known ? "replace" : "keep";
}

/** Gibt Meldungen zu Lektionen zurück, die sich nicht kopieren liessen. */
export async function installLessons(): Promise<string[]> {
  // Gilt pro Gerät und Datenordner
  const key = `amky-lektionen:${await getDataDir()}`;
  const known: Record<string, string> = JSON.parse(localStorage.getItem(key) ?? "{}");
  const { lessonFiles } = await import("./lesson-files.ts");
  const { chapters } = buildLibrary(await listChapters());
  const problems: string[] = [];
  for (const [path, shipped] of Object.entries(lessonFiles)) {
    if (known[path] === shipped) continue;
    const result = parseChapter(shipped);
    if (!result.ok) throw new Error(`${path}: ${result.errors.join(" ")}`);
    const { chapter } = result;
    const place = JSON.stringify(titles(chapter));
    try {
      const saved = await loadChapter(chapter);
      const action = lessonAction(shipped, saved, known[path]);
      // Hat der Nutzer das Kapitel umbenannt, gibt es die ids schon.
      const others = chapters.filter((other) => JSON.stringify(titles(other)) !== place);
      if (action !== "keep" && findIdClash(chapter, others)) continue;
      if (action !== "keep") await saveChapter(chapter, shipped, action === "replace");
      known[path] = action !== "keep" || saved === shipped ? shipped : (known[path] ?? "");
    } catch (error) {
      problems.push(`Lektion „${chapter.chapter}“: ${error}`);
    }
  }
  localStorage.setItem(key, JSON.stringify(known));
  return problems;
}
