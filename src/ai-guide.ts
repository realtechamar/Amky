// Bereich „Mit KI erstellen“ (schneller Workflow ohne API-Schlüssel):
// 1. Prompt kopieren und in den Chat einfügen, in dem der Stoff gelernt wurde.
// 2. KI-Antwort ins Feld einfügen -> automatische JSON-Erkennung & Prüfung über format.ts -> Direkt-Import.
// Enthält zusätzlich den sokratischen KI-Tutor-Prompt zum Verstehen ohne Abschreiben.
import guideDe from "./ki-anleitung.md?raw";
import guideEn from "./ki-anleitung-en.md?raw";
import { parseAiResponse } from "./ai-workflow.ts";
import { button, element } from "./dom.ts";
import type { Chapter } from "./format.ts";
import { getLanguage, t, tPlural } from "./i18n.ts";

/** Der Codeblock der Anleitung, auch mit Windows-Zeilenenden */
const extractCodeBlock = (raw: string) => raw.replaceAll("\r\n", "\n").split(/^```\n/m)[1].trim();
const PROMPT_DE = extractCodeBlock(guideDe);
const PROMPT_EN = extractCodeBlock(guideEn);
const currentPrompt = () => (getLanguage() === "en" ? PROMPT_EN : PROMPT_DE);

export interface AiGuideOptions {
  onImportChapter?: (chapter: Chapter, json: string) => void;
  onImportFile?: () => void;
}

export function aiGuide(optionsOrImport?: AiGuideOptions | (() => void)): HTMLElement {
  const options: AiGuideOptions = typeof optionsOrImport === "function"
    ? { onImportFile: optionsOrImport }
    : (optionsOrImport ?? {});

  let shownPrompt: "json" | "tutor" = "json";
  let recognized: { chapter: Chapter; json: string } | null = null;

  const status = element("p", "", "hinweis");
  status.role = "status";

  const previewText = element("textarea", currentPrompt(), "feld");
  previewText.readOnly = true;
  previewText.rows = 11;
  previewText.ariaLabel = t("ai.previewAria");

  const previewLabel = element("p", t("ai.previewJson"), "hinweis");
  const previewBox = element("div", [], "ki-vorschau");
  previewBox.hidden = true;

  const updatePreview = (kind: "json" | "tutor") => {
    shownPrompt = kind;
    previewText.value = kind === "json" ? currentPrompt() : t("ai.tutorPrompt");
    previewLabel.textContent = kind === "json"
      ? t("ai.previewJson")
      : t("ai.previewTutor");
  };

  const toggleBtn = button(t("ai.showPrompt"), () => {
    updatePreview(shownPrompt);
    previewBox.hidden = !previewBox.hidden;
    toggleBtn.textContent = previewBox.hidden ? t("ai.showPrompt") : t("ai.hidePrompt");
    toggleBtn.ariaExpanded = String(!previewBox.hidden);
  }, "filter-knopf");
  toggleBtn.ariaExpanded = "false";

  const switchPreviewBtn = button(t("ai.switchPrompt"), () => {
    updatePreview(shownPrompt === "json" ? "tutor" : "json");
  }, "filter-knopf");
  previewBox.append(element("div", [previewLabel, switchPreviewBtn], "kopfzeile"), previewText);

  async function copyText(content: string): Promise<boolean> {
    if (!content) return true;
    try {
      await navigator.clipboard.writeText(content);
      return true;
    } catch {
      previewBox.hidden = false;
      toggleBtn.textContent = t("ai.hidePrompt");
      toggleBtn.ariaExpanded = "true";
      previewText.value = content;
      previewText.select();
      return document.execCommand("copy");
    }
  }

  async function copyPrompt(kind: "json" | "tutor"): Promise<void> {
    updatePreview(kind);
    const ok = await copyText(previewText.value);
    status.className = "hinweis";
    if (!ok) {
      status.textContent = t("ai.copyFailed");
      return;
    }
    status.textContent = kind === "json"
      ? t("ai.copiedJson")
      : t("ai.copiedTutor");
  }

  // --- Schritt 2: KI-Antwort hier einfügen -> automatische JSON-Erkennung & Import ---
  const pasteBox = element("textarea", "", "feld ki-antwort");
  pasteBox.rows = 4;
  pasteBox.placeholder = t("ai.pastePlaceholder");
  pasteBox.ariaLabel = t("ai.pasteAria");
  pasteBox.spellcheck = false;

  const detectBox = element("div", [], "ki-erkannt");
  detectBox.hidden = true;
  detectBox.role = "status";

  const evaluatePaste = () => {
    const raw = pasteBox.value.trim();
    if (!raw) {
      recognized = null;
      detectBox.hidden = true;
      detectBox.replaceChildren();
      return;
    }
    const result = parseAiResponse(raw);
    if (!result.ok) {
      recognized = null;
      detectBox.className = "ki-erkannt ki-erkannt-fehler";
      detectBox.hidden = false;
      detectBox.replaceChildren(
        element("strong", t("ai.notRecognized")),
        element("ul", result.errors.slice(0, 4).map((err) => element("li", err))),
      );
      return;
    }

    recognized = { chapter: result.chapter, json: result.json };
    const { chapter } = result;
    const summaryParts = [
      tPlural(chapter.cards.length, "unit.card.one", "unit.card.many"),
      tPlural(chapter.quiz.length, "unit.quiz.one", "unit.quiz.many"),
      ...(chapter.typing?.length ? [tPlural(chapter.typing.length, "unit.typingLine.one", "unit.typingLine.many")] : []),
      ...(chapter.script ? [t("ai.scriptLabel")] : []),
    ];

    const importNowBtn = button(t("common.import"), () => {
      if (!recognized) return;
      if (options.onImportChapter) {
        const picked = recognized;
        pasteBox.value = "";
        recognized = null;
        detectBox.hidden = true;
        options.onImportChapter(picked.chapter, picked.json);
      } else {
        options.onImportFile?.();
      }
    }, "primaer");

    detectBox.className = "ki-erkannt ki-erkannt-ok";
    detectBox.hidden = false;
    detectBox.replaceChildren(
      element("div", [
        element("strong", t("ai.recognized", { topic: chapter.topic, chapter: chapter.chapter })),
        element("span", summaryParts.join(" · "), "kachel-info"),
      ], "ki-erkannt-text"),
      importNowBtn,
    );
  };

  pasteBox.addEventListener("input", evaluatePaste);

  const actionRow = element("div", [
    button(t("ai.copyPromptBtn"), () => void copyPrompt("json"), "primaer"),
    button(t("ai.copyTutorBtn"), () => void copyPrompt("tutor"), "filter-knopf"),
    toggleBtn,
    ...(options.onImportFile ? [button(t("ai.importFileBtn"), options.onImportFile, "filter-knopf")] : []),
  ], "ki-sekundaer");

  return element("section", [
    element("h2", t("ai.heading"), "abschnitt-titel"),
    element("div", [
      element("div", [
        element("p", t("ai.step1Label"), "ki-schritt-titel"),
        element("p", t("ai.hint"), "hinweis"),
        actionRow,
        status,
        previewBox,
      ], "ki-schritt"),
      element("div", [
        element("label", [t("ai.step2Label"), pasteBox]),
        detectBox,
      ], "ki-schritt ki-einfuegen"),
    ], "bereich ki ki-workflow"),
  ], "ki-abschnitt");
}
