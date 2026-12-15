// Import von Lerndateien, Audios und Bildern. „Wohin?“ fragt nach dem Ordner, danach folgt eine
// Rückfrage, wenn es das Kapitel dort schon gibt.
import { resolveConflict, type ConflictDecision } from "./conflict.ts";
import { button, element, pageTitle, plural } from "./dom.ts";
import { extractImportZip } from "./export.ts";
import { createFolderPicker } from "./folder-picker.ts";
import { parseChapter, type Chapter } from "./format.ts";
import { buildLibrary, findIdClash, formatPath, mediaPathsFor, titles } from "./library.ts";
import {
  checkAudioFileLimit,
  checkChapterJsonLimit,
  checkMaterialFileLimit,
  checkZipFileLimit,
} from "./limits.ts";
import { isAndroid } from "./platform.ts";
import { showPage } from "./shell.ts";
import { listChapters, loadChapter, saveChapter, saveMedia } from "./storage.ts";
import type { Place } from "./topic.ts";

interface ImportPanel {
  panel: HTMLElement;
  /** Entfernt die letzte Meldung. */
  clear: () => void;
  /** Führt ein bereits über format.ts geprüftes Kapitel (z. B. aus KI-Antwort) in den normalen Import («Wohin?»). */
  importParsedChapter: (chapter: Chapter, json: string, sourceName?: string) => void;
}

const MEDIA = /\.(mp3|wav|png|jpe?g|gif|webp|svg)$/i;

/** Meldung zu einer importierten Datei. Eine Rückfrage ersetzt später ihren eigenen Inhalt. */
interface Report {
  node: HTMLElement;
  saved: boolean;
}

/** Eine gültige Lerndatei, die auf ihren Ordner wartet */
interface Incoming {
  file: File;
  chapter: Chapter;
  json: string;
}

/** Bereich „Eigene Themen“ der Startseite */
export function createImportPanel(
  place: Place,
  openCreate: () => void,
  showPanel: () => void = place.home,
): ImportPanel {
  const input = element("input");
  input.type = "file";
  input.multiple = true;
  // Android kennt .json/.zip oft nicht und würde die Dateien ausgrauen.
  if (!isAndroid()) input.accept = ".json,.zip,.mp3,.wav,.png,.jpg,.jpeg,.gif,.webp,.svg";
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
      return chapterReport(chapter, true, savedPathLine(path));
    } catch (error) {
      return failure("Speichern fehlgeschlagen", [String(error)]);
    }
  }

  async function importChapter({ file, chapter, json }: Incoming): Promise<Report> {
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
      element("p", "Dieses Kapitel ist schon gespeichert, aber mit anderem Inhalt. Ersetzen? Deine Änderungen daran gehen dabei verloren."),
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
          ? "Kein Kapitel verwendet eine Datei mit diesem Namen. Importiere zuerst die Lerndatei. Ein Audio kannst du auch beim Kapitel unter „Bearbeiten“ hinzufügen."
          : `Der Name passt zu mehreren Dateien: ${paths.join(", ")}`,
      ]);
    }
    await saveMedia(paths[0], file);
    return {
      node: element("div", [element("h3", file.name), savedPathLine(paths[0])]),
      saved: true,
    };
  }

  /** Zeigt die Import-Seite mit den Meldungen und Konfliktrückfragen. */
  async function show(changed: boolean): Promise<void> {
    const current = reports; // Das Neuzeichnen der Seite leert die Meldungen.
    if (changed) await place.reload();
    showPanel();
    reports = current;
    output.replaceChildren(...reports);
  }

  async function importAll(
    incoming: Incoming[],
    media: File[],
    failed: Report[],
    onProgress: (text: string) => void,
  ): Promise<void> {
    const results = [...failed];
    const run = async (file: File, action: () => Promise<Report>) => {
      onProgress(`${file.name} wird importiert …`); // Grosse Audios brauchen einige Sekunden.
      try {
        results.push(await action());
      } catch (error) {
        results.push(failure(`${file.name}: Import fehlgeschlagen`, [String(error)]));
      }
    };
    // Lerndateien zuerst: Erst sie sagen, wohin Audios und Bilder gehören.
    for (const entry of incoming) await run(entry.file, () => importChapter(entry));
    for (const file of media) await run(file, () => importMedia(file));
    reports = results.map(({ node }) => node);
    await show(results.some(({ saved }) => saved));
  }

  /** „Wohin?“: pro Lerndatei Thema und Unterthema, vorausgewählt ist, was in der Datei steht */
  function askPlace(incoming: Incoming[], media: File[], failed: Report[]): void {
    const { chapters, materials } = place.library();
    const status = element("div");
    status.role = "status";
    const entries = incoming.map((entry) => {
      const { chapter } = entry;
      const picker = createFolderPicker(2);
      picker.update(chapters, [chapter.topic, chapter.subtopic], materials);
      const content = `${plural(chapter.cards.length, "Karte", "Karten")} und ` +
        plural(chapter.quiz.length, "Quizfrage", "Quizfragen");
      const node = element("section", [
        element("h2", chapter.chapter),
        element("p", `${content} aus ${entry.file.name}`, "hinweis"),
        picker.node,
      ], "bereich");
      return { entry, picker, node };
    });

    const submit = element("button", "Importieren", "primaer");
    const form = element("form", [
      ...entries.map(({ node }) => node),
      status,
      element("div", [submit, button("Abbrechen", place.home)], "knoepfe"),
    ], "erstellen");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const placed = entries.map(({ entry, picker }) => putInto(entry, picker.read()));
      if (placed.some(({ chapter }) => !chapter.topic || !chapter.subtopic)) {
        status.replaceChildren(element("p", "Gib dem neuen Ordner einen Namen.", "fehler"));
        return;
      }
      for (const control of form.querySelectorAll<HTMLButtonElement>("button, select, input")) {
        control.disabled = true;
      }
      void importAll(placed, media, failed, (text) => status.replaceChildren(element("p", text)));
    });
    showPage([
      pageTitle("Importieren", "Wohin?",
        "Vorausgewählt ist, was in der Datei steht. Wähle einen anderen Ordner oder lege einen neuen an."),
      form,
    ], showPanel, undefined, { nav: "erstellen" });
  }

  input.addEventListener("change", async () => {
    const files = [...(input.files ?? [])];
    input.value = ""; // damit dieselbe Datei erneut gewählt werden kann
    if (files.length === 0) return;
    const rawMedia = files.filter((file) => MEDIA.test(file.name));
    const media: File[] = [];
    const incoming: Incoming[] = [];
    const failed: Report[] = [];

    for (const file of rawMedia) {
      const limitErr = /\.(mp3|wav)$/i.test(file.name)
        ? checkAudioFileLimit(file.name, file.size)
        : checkMaterialFileLimit(file.name, file.size);
      if (limitErr) failed.push(failure(`${file.name} ist zu gross`, [limitErr]));
      else media.push(file);
    }

    for (const file of files.filter((file) => !rawMedia.includes(file))) {
      if (/\.zip$/i.test(file.name)) {
        const zipErr = checkZipFileLimit(file.name, file.size);
        if (zipErr) {
          failed.push(failure(`${file.name} ist zu gross`, [zipErr]));
          continue;
        }
        try {
          const extracted = extractImportZip(new Uint8Array(await file.arrayBuffer()));
          if (extracted.chapters.length === 0 && extracted.media.length === 0) {
            failed.push(failure(`${file.name} enthält keine Lern- oder Mediendateien`, []));
            continue;
          }
          for (const entry of extracted.chapters) {
            const result = parseChapter(entry.json);
            if (result.ok) {
              const virtualFile = new File([entry.json], entry.name, { type: "application/json" });
              incoming.push({ file: virtualFile, chapter: result.chapter, json: entry.json });
            } else {
              failed.push(failure(`${entry.name} (${file.name}) ist ungültig`, result.errors));
            }
          }
          for (const item of extracted.media) {
            const buf = item.bytes.buffer.slice(item.bytes.byteOffset, item.bytes.byteOffset + item.bytes.byteLength) as ArrayBuffer;
            media.push(new File([buf], item.name));
          }
        } catch (error) {
          failed.push(failure(`${file.name}: ZIP konnte nicht gelesen werden`, [String(error)]));
        }
        continue;
      }
      const jsonErr = checkChapterJsonLimit(file.name, file.size);
      if (jsonErr) {
        failed.push(failure(`${file.name} ist zu gross`, [jsonErr]));
        continue;
      }
      try {
        const json = await file.text();
        const result = parseChapter(json);
        if (result.ok) incoming.push({ file, chapter: result.chapter, json });
        else failed.push(failure(`${file.name} ist ungültig`, result.errors));
      } catch (error) {
        failed.push(failure(`${file.name}: Import fehlgeschlagen`, [String(error)]));
      }
    }
    if (incoming.length > 0) askPlace(incoming, media, failed);
    else await importAll([], media, failed, (text) => output.replaceChildren(element("p", text)));
  });

  const panel = element("section", [
    element("h2", "Eigene Themen"),
    element("p", "Lerndatei (.json/.zip), Audio (MP3/WAV) und Bilder importieren oder ein Thema von Hand anlegen.", "hinweis"),
    element("div", [
      button("Importieren", () => input.click()),
      button("Thema erstellen", openCreate, "primaer"),
    ], "knoepfe gleich"),
    input,
    output,
  ], "bereich");
  return {
    panel,
    clear: () => output.replaceChildren(...(reports = [])),
    importParsedChapter: (chapter: Chapter, json: string, sourceName = "KI-Antwort.json") => {
      const virtualFile = new File([json], sourceName, { type: "application/json" });
      askPlace([{ file: virtualFile, chapter, json }], [], []);
    },
  };
}

/** Kompakter Pfad mit Ellipsis und vollständigem Pfad im Tooltip */
function savedPathLine(path: string): HTMLElement {
  const code = element("code", path, "pfad-kurz");
  code.title = path;
  return element("p", ["Gespeichert: ", code], "pfad-zeile");
}

/** Die Lerndatei mit dem gewählten Ordner. Ohne Änderung bleibt sie Zeichen für Zeichen gleich. */
function putInto(entry: Incoming, [topic, subtopic]: string[]): Incoming {
  if (topic === entry.chapter.topic && subtopic === entry.chapter.subtopic) return entry;
  const chapter = { ...entry.chapter, topic, subtopic };
  return { ...entry, chapter, json: JSON.stringify(chapter, null, 2) };
}
