// Import von Lerndateien, Audios und Bildern. „Wohin?“ fragt nach dem Ordner, danach folgt eine
// Rückfrage, wenn es das Kapitel dort schon gibt.
import { resolveConflict, type ConflictDecision } from "./conflict.ts";
import { button, element, pageTitle } from "./dom.ts";
import { extractImportZip } from "./export.ts";
import { createFolderPicker } from "./folder-picker.ts";
import { parseChapter, type Chapter } from "./format.ts";
import { t, tPlural } from "./i18n.ts";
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
      element("p", t("import.cardsAndQuiz", {
        cards: tPlural(chapter.cards.length, "unit.card.one", "unit.card.many"),
        quiz: tPlural(chapter.quiz.length, "unit.quiz.one", "unit.quiz.many"),
      })),
      ...message,
    ]);
    return { node, saved };
  }

  async function save(chapter: Chapter, json: string, replace: boolean): Promise<Report> {
    try {
      const path = await saveChapter(chapter, json, replace);
      return chapterReport(chapter, true, savedPathLine(path));
    } catch (error) {
      return failure(t("import.saveFailed"), [String(error)]);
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
    if (clash) return failure(t("import.cannotImport", { name: file.name }), [clash]);

    if (existing === null) return save(chapter, json, false);

    // Ist die gespeicherte Datei beschädigt, entscheidet immer der Nutzer.
    const decision: ConflictDecision = existing.ok
      ? resolveConflict(existing.chapter, chapter)
      : "ask";
    const kept = () =>
      chapterReport(chapter, false, element("p", t("import.keptUnchanged")));
    if (decision === "replace") return save(chapter, json, true);
    if (decision === "keep") return kept();

    const question = chapterReport(
      chapter,
      false,
      element("p", t("import.conflictAsk")),
      element("div", [
        button(t("import.replace"), async () => answer(await save(chapter, json, true))),
        button(t("import.keep"), () => void answer(kept())),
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
      return failure(t("import.cannotImport", { name: file.name }), [
        paths.length === 0
          ? t("import.mediaUnused")
          : t("import.mediaAmbiguous", { paths: paths.join(", ") }),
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
      onProgress(t("import.importing", { name: file.name })); // Grosse Audios brauchen einige Sekunden.
      try {
        results.push(await action());
      } catch (error) {
        results.push(failure(t("import.failedTitle", { name: file.name }), [String(error)]));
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
      const content = t("import.cardsAndQuiz", {
        cards: tPlural(chapter.cards.length, "unit.card.one", "unit.card.many"),
        quiz: tPlural(chapter.quiz.length, "unit.quiz.one", "unit.quiz.many"),
      });
      const node = element("section", [
        element("h2", chapter.chapter),
        element("p", t("import.fromFile", { content, name: entry.file.name }), "hinweis"),
        picker.node,
      ], "bereich");
      return { entry, picker, node };
    });

    const submit = element("button", t("common.import"), "primaer");
    const form = element("form", [
      ...entries.map(({ node }) => node),
      status,
      element("div", [submit, button(t("common.cancel"), place.home)], "knoepfe"),
    ], "erstellen");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const placed = entries.map(({ entry, picker }) => putInto(entry, picker.read()));
      if (placed.some(({ chapter }) => !chapter.topic || !chapter.subtopic)) {
        status.replaceChildren(element("p", t("manage.errFolderName"), "fehler"));
        return;
      }
      for (const control of form.querySelectorAll<HTMLButtonElement>("button, select, input")) {
        control.disabled = true;
      }
      void importAll(placed, media, failed, (text) => status.replaceChildren(element("p", text)));
    });
    showPage([
      pageTitle(t("common.import"), t("import.whereTitle"), t("import.whereHint")),
      form,
    ], showPanel, undefined, { nav: "erstellen", rerender: () => askPlace(incoming, media, failed) });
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
      if (limitErr) failed.push(failure(t("import.tooBig", { name: file.name }), [limitErr]));
      else media.push(file);
    }

    for (const file of files.filter((file) => !rawMedia.includes(file))) {
      if (/\.zip$/i.test(file.name)) {
        const zipErr = checkZipFileLimit(file.name, file.size);
        if (zipErr) {
          failed.push(failure(t("import.tooBig", { name: file.name }), [zipErr]));
          continue;
        }
        try {
          const extracted = extractImportZip(new Uint8Array(await file.arrayBuffer()));
          if (extracted.chapters.length === 0 && extracted.media.length === 0) {
            failed.push(failure(t("import.zipEmpty", { name: file.name }), []));
            continue;
          }
          for (const entry of extracted.chapters) {
            const result = parseChapter(entry.json);
            if (result.ok) {
              const virtualFile = new File([entry.json], entry.name, { type: "application/json" });
              incoming.push({ file: virtualFile, chapter: result.chapter, json: entry.json });
            } else {
              failed.push(failure(t("import.invalidInZip", { entry: entry.name, zip: file.name }), result.errors));
            }
          }
          for (const item of extracted.media) {
            const buf = item.bytes.buffer.slice(item.bytes.byteOffset, item.bytes.byteOffset + item.bytes.byteLength) as ArrayBuffer;
            media.push(new File([buf], item.name));
          }
        } catch (error) {
          failed.push(failure(t("import.zipFailed", { name: file.name }), [String(error)]));
        }
        continue;
      }
      const jsonErr = checkChapterJsonLimit(file.name, file.size);
      if (jsonErr) {
        failed.push(failure(t("import.tooBig", { name: file.name }), [jsonErr]));
        continue;
      }
      try {
        const json = await file.text();
        const result = parseChapter(json);
        if (result.ok) incoming.push({ file, chapter: result.chapter, json });
        else failed.push(failure(t("import.invalidFile", { name: file.name }), result.errors));
      } catch (error) {
        failed.push(failure(t("import.failedTitle", { name: file.name }), [String(error)]));
      }
    }
    if (incoming.length > 0) askPlace(incoming, media, failed);
    else await importAll([], media, failed, (text) => output.replaceChildren(element("p", text)));
  });

  const heading = element("h2", t("editor.ownTopics"));
  const desc = element("p", t("import.panelDesc"), "hinweis");
  const importBtn = button(t("common.import"), () => input.click());
  const createBtn = button(t("editor.createTitle"), openCreate, "primaer");
  const panel = element("section", [
    heading,
    desc,
    element("div", [importBtn, createBtn], "knoepfe gleich"),
    input,
    output,
  ], "bereich");
  return {
    panel,
    clear: () => {
      heading.textContent = t("editor.ownTopics");
      desc.textContent = t("import.panelDesc");
      importBtn.textContent = t("common.import");
      createBtn.textContent = t("editor.createTitle");
      output.replaceChildren(...(reports = []));
    },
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
  return element("p", [t("import.savedPrefix"), code], "pfad-zeile");
}

/** Die Lerndatei mit dem gewählten Ordner. Ohne Änderung bleibt sie Zeichen für Zeichen gleich. */
function putInto(entry: Incoming, [topic, subtopic]: string[]): Incoming {
  if (topic === entry.chapter.topic && subtopic === entry.chapter.subtopic) return entry;
  const chapter = { ...entry.chapter, topic, subtopic };
  return { ...entry, chapter, json: JSON.stringify(chapter, null, 2) };
}
