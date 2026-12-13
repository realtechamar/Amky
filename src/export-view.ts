// Export-Ansicht: lernapp-v1-ZIP (optional mit Audio) und Anki-CSV (Semikolon, UTF-8)
import { strToU8 } from "fflate";
import { button, element, pageTitle, plural } from "./dom.ts";
import { buildExportZip, exportAnkiCsv, exportFilename, markExportDone } from "./export.ts";
import type { Chapter } from "./format.ts";
import { mediaPaths } from "./library.ts";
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

  const zipBtn = button("Als Amky-ZIP exportieren", async () => {
    zipBtn.disabled = csvBtn.disabled = true;
    showStatus("ZIP wird erstellt …");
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
      const zip = buildExportZip(chapters, media);
      const fileName = exportFilename(scopeLabel, "zip");
      const saved = await saveExportFile(fileName, zip, "application/zip");
      markExportDone();
      const note = missing.length > 0 ? ` (${plural(missing.length, "Mediendatei", "Mediendateien")} fehlten)` : "";
      showStatus(saved ? `Gespeichert: ${saved}${note}` : `Export bereitgestellt (${fileName})${note}.`);
    } catch (error) {
      showStatus(`Export fehlgeschlagen: ${error}`, true);
    } finally {
      zipBtn.disabled = chapters.length === 0;
      csvBtn.disabled = cardCount === 0;
    }
  }, "primaer");
  zipBtn.disabled = chapters.length === 0;

  const csvBtn = button("Als Anki-CSV exportieren", async () => {
    zipBtn.disabled = csvBtn.disabled = true;
    showStatus("CSV wird erstellt …");
    try {
      const csv = exportAnkiCsv(chapters);
      const fileName = exportFilename(scopeLabel, "csv");
      const saved = await saveExportFile(fileName, strToU8(csv), "text/csv;charset=utf-8");
      markExportDone();
      showStatus(saved ? `Gespeichert: ${saved}` : `Export bereitgestellt (${fileName}).`);
    } catch (error) {
      showStatus(`Export fehlgeschlagen: ${error}`, true);
    } finally {
      zipBtn.disabled = chapters.length === 0;
      csvBtn.disabled = cardCount === 0;
    }
  });
  csvBtn.disabled = cardCount === 0;

  const summary = [
    plural(chapters.length, "Kapitel", "Kapitel"),
    plural(cardCount, "Karte", "Karten"),
    plural(quizCount, "Quizfrage", "Quizfragen"),
    ...(audioPaths.length > 0 ? [plural(audioPaths.length, "Audio", "Audios")] : []),
  ].join(" · ");

  showPage([
    pageTitle(`Export · ${scopeLabel}`, "Lerninhalte exportieren", summary),
    element("div", [
      element("section", [
        element("h2", "Amky-ZIP (lernapp-v1)"),
        element("p",
          "Enthält alle gewählten Kapitel als JSON-Dateien (und verknüpfte Bilder). Lässt sich direkt wieder in Amky importieren.",
          "hinweis"),
        element("label", [
          includeAudio,
          audioPaths.length > 0
            ? `Audio-Dateien einschliessen (${plural(audioPaths.length, "Datei", "Dateien")})`
            : "Keine Audio-Dateien vorhanden",
        ], "option"),
        element("div", [zipBtn], "knoepfe"),
      ], "bereich"),
      element("section", [
        element("h2", "Anki-CSV"),
        element("p",
          "Alle Lernkarten als UTF-8-CSV (Vorderseite;Rückseite, Semikolon-getrennt). Direkt in Anki importierbar.",
          "hinweis"),
        element("div", [csvBtn], "knoepfe"),
      ], "bereich"),
    ], "bereiche"),
    status,
  ], back);
  if (!zipBtn.disabled) zipBtn.focus();
}
