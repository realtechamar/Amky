// Export-Ansicht: lernapp-v1-ZIP (optional mit Audio) und Anki-CSV (Semikolon, UTF-8)
import { strToU8 } from "fflate";
import { button, element, pageTitle } from "./dom.ts";
import { buildExportZip, exportAnkiCsv, exportFilename, markExportDone } from "./export.ts";
import type { Chapter } from "./format.ts";
import { t, tPlural } from "./i18n.ts";
import { mediaPaths } from "./library.ts";
import { filterProgressForChapters, type Progress } from "./progress.ts";
import { readProgress } from "./progress-store.ts";
import { showPage } from "./shell.ts";
import { readMedia, saveExportFile } from "./storage.ts";

export function showExport(chapters: Chapter[], scopeLabel: string, back: () => void): void {
  const cardCount = chapters.reduce((sum, ch) => sum + ch.cards.length, 0);
  const quizCount = chapters.reduce((sum, ch) => sum + ch.quiz.length, 0);
  const audioPaths = [...new Set(chapters.flatMap((ch) => (ch.audio ? [ch.audio] : [])))];
  const imagePaths = [...mediaPaths(chapters)].filter((path) => path.startsWith("bilder/"));

  const status = element("p", "", "hinweis");
  status.ariaLive = "polite";
  const showStatus = (message: string, failed = false) => {
    status.textContent = message;
    status.className = failed ? "fehler" : "hinweis";
  };

  const includeAudio = element("input");
  includeAudio.type = "checkbox";
  includeAudio.disabled = audioPaths.length === 0;

  const zipBtn = button(t("export.zipBtn"), async () => {
    zipBtn.disabled = csvBtn.disabled = true;
    showStatus(t("export.zipCreating"));
    try {
      const media: Record<string, Uint8Array> = {};
      const missing: string[] = [];
      const wanted = [...imagePaths, ...(includeAudio.checked ? audioPaths : [])];
      for (const path of wanted) {
        try {
          media[path] = new Uint8Array(await readMedia(path));
        } catch {
          missing.push(path);
        }
      }
      let exportedProgress: Progress | null = null;
      try {
        const { progress } = await readProgress();
        exportedProgress = filterProgressForChapters(progress, chapters, true);
      } catch {
        // Fortschritt unlesbar → Kapitel und Medien trotzdem exportieren.
      }
      const zip = buildExportZip(chapters, media, exportedProgress);
      const fileName = exportFilename(scopeLabel, "zip");
      const saved = await saveExportFile(fileName, zip, "application/zip");
      markExportDone();
      const note = missing.length > 0
        ? t("export.missingMedia", { count: tPlural(missing.length, "unit.mediaFile.one", "unit.mediaFile.many") })
        : "";
      showStatus(saved ? t("export.saved", { path: saved, note }) : t("export.ready", { file: fileName, note }));
    } catch (error) {
      showStatus(t("export.failed", { error: String(error) }), true);
    } finally {
      zipBtn.disabled = chapters.length === 0;
      csvBtn.disabled = cardCount === 0;
    }
  }, "primaer");
  zipBtn.disabled = chapters.length === 0;

  const csvBtn = button(t("export.csvBtn"), async () => {
    zipBtn.disabled = csvBtn.disabled = true;
    showStatus(t("export.csvCreating"));
    try {
      const csv = exportAnkiCsv(chapters);
      const fileName = exportFilename(scopeLabel, "csv");
      const saved = await saveExportFile(fileName, strToU8(csv), "text/csv;charset=utf-8");
      markExportDone();
      showStatus(saved ? t("export.saved", { path: saved, note: "" }) : t("export.ready", { file: fileName, note: "" }));
    } catch (error) {
      showStatus(t("export.failed", { error: String(error) }), true);
    } finally {
      zipBtn.disabled = chapters.length === 0;
      csvBtn.disabled = cardCount === 0;
    }
  });
  csvBtn.disabled = cardCount === 0;

  const summary = [
    tPlural(chapters.length, "unit.chapter.one", "unit.chapter.many"),
    tPlural(cardCount, "unit.card.one", "unit.card.many"),
    tPlural(quizCount, "unit.quiz.one", "unit.quiz.many"),
    ...(audioPaths.length > 0 ? [tPlural(audioPaths.length, "unit.audio.one", "unit.audio.many")] : []),
  ].join(" · ");

  showPage([
    pageTitle(t("export.place", { scope: scopeLabel }), t("export.title"), summary),
    element("div", [
      element("section", [
        element("h2", t("export.zipHeading")),
        element("p", t("export.zipDesc"), "hinweis"),
        element("label", [
          includeAudio,
          audioPaths.length > 0
            ? t("export.includeAudio", { count: tPlural(audioPaths.length, "unit.file.one", "unit.file.many") })
            : t("export.noAudio"),
        ], "option"),
        element("div", [zipBtn], "knoepfe"),
      ], "bereich"),
      element("section", [
        element("h2", t("export.csvHeading")),
        element("p", t("export.csvDesc"), "hinweis"),
        element("div", [csvBtn], "knoepfe"),
      ], "bereich"),
    ], "bereiche"),
    status,
  ], back, undefined, { rerender: () => showExport(chapters, scopeLabel, back) });
  if (!zipBtn.disabled) zipBtn.focus();
}
