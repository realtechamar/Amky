// Import einer Lerndatei, mit Rückfrage, wenn das Kapitel schon gespeichert ist
import { resolveConflict, type ConflictDecision } from "./conflict.ts";
import { button, element, plural } from "./dom.ts";
import { parseChapter, type Chapter } from "./format.ts";
import { buildLibrary, findIdClash, formatPath, titles } from "./library.ts";
import { listChapters, loadChapter, saveChapter } from "./storage.ts";

interface ImportPanel {
  panel: HTMLElement;
  /** Entfernt die letzte Meldung. */
  clear: () => void;
}

/** Bereich „Eigene Themen“ der Startseite. `onSaved` lädt die Themen neu. */
export function createImportPanel(
  onSaved: () => Promise<void>,
  openCreate: () => void,
): ImportPanel {
  const input = element("input");
  input.type = "file";
  input.accept = ".json,application/json";
  input.hidden = true;
  const output = element("div", [], "meldung");
  output.ariaLive = "polite";

  function showErrors(title: string, errors: string[]): void {
    const list = element("ul", errors.map((error) => element("li", error)));
    output.replaceChildren(element("h3", title, "fehler"), list);
  }

  function showChapter(chapter: Chapter, ...message: HTMLElement[]): void {
    output.replaceChildren(
      element("h3", formatPath(titles(chapter))),
      element("p", `${plural(chapter.cards.length, "Karte", "Karten")} und ${plural(chapter.quiz.length, "Quizfrage", "Quizfragen")}`),
      ...message,
    );
  }

  async function save(chapter: Chapter, json: string, replace: boolean): Promise<void> {
    try {
      const path = await saveChapter(chapter, json, replace);
      await onSaved(); // zeichnet die Startseite neu und leert dabei die Meldung
      showChapter(chapter, element("p", `Gespeichert: ${path}`));
    } catch (error) {
      showErrors("Speichern fehlgeschlagen", [String(error)]);
    }
  }

  async function importFile(file: File): Promise<void> {
    const json = await file.text();
    const result = parseChapter(json);
    if (!result.ok) {
      showErrors("Datei ist ungültig", result.errors);
      return;
    }
    const { chapter } = result;

    const saved = await loadChapter(chapter);
    const existing = saved === null ? null : parseChapter(saved);

    // Das Kapitel, das ersetzt würde, darf dieselben ids haben, jedes andere nicht.
    const replaced = [chapter, ...(existing?.ok ? [existing.chapter] : [])].map((c) =>
      JSON.stringify(titles(c)),
    );
    const others = buildLibrary(await listChapters()).chapters.filter(
      (other) => !replaced.includes(JSON.stringify(titles(other))),
    );
    const clash = findIdClash(chapter, others);
    if (clash) {
      showErrors("Datei kann nicht importiert werden", [clash]);
      return;
    }

    if (existing === null) {
      await save(chapter, json, false);
      return;
    }

    // Ist die gespeicherte Datei beschädigt, entscheidet immer der Nutzer.
    const decision: ConflictDecision = existing.ok
      ? resolveConflict(existing.chapter, chapter)
      : "ask";
    const kept = () =>
      showChapter(chapter, element("p", "Gespeicherte Fassung bleibt unverändert."));

    if (decision === "replace") {
      await save(chapter, json, true);
    } else if (decision === "keep") {
      kept();
    } else {
      showChapter(
        chapter,
        element("p", "Dieses Kapitel ist schon gespeichert. Ersetzen?"),
        element("div", [
          button("Ersetzen", () => void save(chapter, json, true)),
          button("Behalten", kept),
        ], "knoepfe"),
      );
    }
  }

  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      await importFile(file);
    } catch (error) {
      showErrors("Import fehlgeschlagen", [String(error)]);
    }
    input.value = ""; // damit dieselbe Datei erneut gewählt werden kann
  });

  const panel = element("section", [
    element("h2", "Eigene Themen"),
    element("p", "Lerndatei von Claude oder Gemini importieren oder ein Thema selbst anlegen.", "hinweis"),
    element("div", [
      button("Importieren", () => input.click()),
      button("Thema erstellen", openCreate, "primaer"),
    ], "knoepfe gleich"),
    input,
    output,
  ], "bereich");
  return { panel, clear: () => output.replaceChildren() };
}
