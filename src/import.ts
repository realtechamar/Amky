// Import von Lerndateien, Audios und Bildern, mit Rückfrage, wenn das Kapitel schon gespeichert ist
import { resolveConflict, type ConflictDecision } from "./conflict.ts";
import { button, element, plural } from "./dom.ts";
import { parseChapter, type Chapter } from "./format.ts";
import { buildLibrary, findIdClash, formatPath, mediaPathsFor, titles } from "./library.ts";
import { isAndroid } from "./platform.ts";
import { listChapters, loadChapter, saveChapter, saveMedia } from "./storage.ts";

interface ImportPanel {
  panel: HTMLElement;
  /** Entfernt die letzte Meldung. */
  clear: () => void;
}

const MEDIA = /\.(mp3|png|jpe?g|gif|webp|svg)$/i;

/** Meldung zu einer importierten Datei. Eine Rückfrage ersetzt später ihren eigenen Inhalt. */
interface Report {
  node: HTMLElement;
  saved: boolean;
}

/** Bereich „Eigene Themen“ der Startseite. `onSaved` lädt die Themen neu. */
export function createImportPanel(
  onSaved: () => Promise<void>,
  openCreate: () => void,
): ImportPanel {
  const input = element("input");
  input.type = "file";
  input.multiple = true;
  // Android kennt .json oft nicht und würde die Dateien ausgrauen.
  if (!isAndroid()) input.accept = ".json,.mp3,.png,.jpg,.jpeg,.gif,.webp,.svg";
  input.hidden = true;
  const output = element("div", [], "meldung");
  output.ariaLive = "polite";
  let reports: HTMLElement[] = [];

  function failure(title: string, errors: string[]): Report {
    const list = element("ul", errors.map((error) => element("li", error)));
    return { node: element("div", [element("h3", title, "fehler"), list]), saved: false };
  }

  function chapterReport(chapter: Chapter, saved: boolean, ...message: HTMLElement[]): Report {
    const node = element("div", [
      element("h3", formatPath(titles(chapter))),
      element("p", `${plural(chapter.cards.length, "Karte", "Karten")} und ${plural(chapter.quiz.length, "Quizfrage", "Quizfragen")}`),
      ...message,
    ]);
    return { node, saved };
  }

  async function save(chapter: Chapter, json: string, replace: boolean): Promise<Report> {
    try {
      const path = await saveChapter(chapter, json, replace);
      return chapterReport(chapter, true, element("p", `Gespeichert: ${path}`));
    } catch (error) {
      return failure("Speichern fehlgeschlagen", [String(error)]);
    }
  }

  async function importChapter(file: File): Promise<Report> {
    const json = await file.text();
    const result = parseChapter(json);
    if (!result.ok) return failure(`${file.name} ist ungültig`, result.errors);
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
    if (clash) return failure(`${file.name} kann nicht importiert werden`, [clash]);

    if (existing === null) return save(chapter, json, false);

    // Ist die gespeicherte Datei beschädigt, entscheidet immer der Nutzer.
    const decision: ConflictDecision = existing.ok
      ? resolveConflict(existing.chapter, chapter)
      : "ask";
    const kept = () =>
      chapterReport(chapter, false, element("p", "Gespeicherte Fassung bleibt unverändert."));
    if (decision === "replace") return save(chapter, json, true);
    if (decision === "keep") return kept();

    const question = chapterReport(
      chapter,
      false,
      element("p", "Dieses Kapitel ist schon gespeichert. Ersetzen?"),
      element("div", [
        button("Ersetzen", async () => answer(await save(chapter, json, true))),
        button("Behalten", () => void answer(kept())),
      ], "knoepfe"),
    );
    const answer = ({ node, saved }: Report) => {
      reports = reports.map((report) => (report === question.node ? node : report));
      return show(saved);
    };
    return question;
  }

  /** Audios und Bilder kommen dorthin, wo ein Kapitel sie erwartet. */
  async function importMedia(file: File): Promise<Report> {
    const paths = mediaPathsFor(file.name, buildLibrary(await listChapters()).chapters);
    if (paths.length !== 1) {
      return failure(`${file.name} kann nicht importiert werden`, [
        paths.length === 0
          ? "Kein Kapitel verwendet eine Datei mit diesem Namen. Importiere zuerst die Lerndatei."
          : `Der Name passt zu mehreren Dateien: ${paths.join(", ")}`,
      ]);
    }
    await saveMedia(paths[0], file);
    return {
      node: element("div", [element("h3", file.name), element("p", `Gespeichert: ${paths[0]}`)]),
      saved: true,
    };
  }

  async function show(changed: boolean): Promise<void> {
    const current = reports; // Das Neuzeichnen der Startseite leert die Meldungen.
    if (changed) await onSaved();
    reports = current;
    output.replaceChildren(...reports);
  }

  input.addEventListener("change", async () => {
    const isChapter = (file: File) => !MEDIA.test(file.name);
    // Lerndateien zuerst: Erst sie sagen, wohin Audios und Bilder gehören.
    const files = [...(input.files ?? [])].sort((a, b) => Number(isChapter(b)) - Number(isChapter(a)));
    input.value = ""; // damit dieselbe Datei erneut gewählt werden kann
    if (files.length === 0) return;
    const results: Report[] = [];
    for (const file of files) {
      // Grosse Audios brauchen einige Sekunden.
      output.replaceChildren(element("p", `${file.name} wird importiert …`));
      try {
        results.push(await (isChapter(file) ? importChapter(file) : importMedia(file)));
      } catch (error) {
        results.push(failure(`${file.name}: Import fehlgeschlagen`, [String(error)]));
      }
    }
    reports = results.map(({ node }) => node);
    await show(results.some(({ saved }) => saved));
  });

  const panel = element("section", [
    element("h2", "Eigene Themen"),
    element("p", "Lerndatei von Claude oder Gemini importieren, auch mit MP3 und Bildern, oder ein Thema selbst anlegen.", "hinweis"),
    element("div", [
      button("Importieren", () => input.click()),
      button("Thema erstellen", openCreate, "primaer"),
    ], "knoepfe gleich"),
    input,
    output,
  ], "bereich");
  return { panel, clear: () => output.replaceChildren(...(reports = [])) };
}
