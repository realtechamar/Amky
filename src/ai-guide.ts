// Bereich „Mit KI erstellen“ (schneller Workflow ohne API-Schlüssel):
// 1. Thema oder Lernstoff eingeben -> ChatGPT, Claude, Gemini oder eigenen KI-Link öffnen (Prompt wird kopiert).
// 2. KI-Antwort ins grosse Feld einfügen -> automatische JSON-Erkennung & Prüfung über format.ts -> Direkt-Import.
// Enthält zusätzlich den sokratischen KI-Tutor-Prompt zum Verstehen ohne Abschreiben.
import guideDe from "./ki-anleitung.md?raw";
import guideEn from "./ki-anleitung-en.md?raw";
import {
  AI_PROVIDERS,
  buildAiLaunch,
  buildPromptWithTopic,
  parseAiResponse,
  type AiProviderId,
} from "./ai-workflow.ts";
import { button, element } from "./dom.ts";
import type { Chapter } from "./format.ts";
import { getLanguage, t, tPlural } from "./i18n.ts";
import { isSafeUrl } from "./material.ts";
import { loadPreferences } from "./preferences.ts";
import { openExternalUrl } from "./storage.ts";

/** Der Codeblock der Anleitung, auch mit Windows-Zeilenenden */
const extractCodeBlock = (raw: string) => raw.replaceAll("\r\n", "\n").split(/^```\n/m)[1].trim();
const PROMPT_DE = extractCodeBlock(guideDe);
const PROMPT_EN = extractCodeBlock(guideEn);
const currentPrompt = () => (getLanguage() === "en" ? PROMPT_EN : PROMPT_DE);

/** Sokratischer Tutor-Prompt: gibt Denkimpulse statt fertiger Lösungen (Scaffolding + Active Recall). */
export const SOCRATIC_TUTOR_PROMPT = `Du bist mein sokratischer Lerncoach. Hilf mir, das folgende Thema wirklich selbst zu verstehen – ohne mir einfach fertige Lösungen vorzukauen.

Regeln:
1. Gib NIE sofort die vollständige Lösung oder Endantwort.
2. Stelle immer nur EINE kurze, gezielte Leitfrage pro Nachricht und warte auf meinen eigenen Versuch.
3. Wenn ich feststecke, gib zuerst einen kleinen Denkanstoss (Scaffolding), erst nach 2 Versuchen einen klareren Hinweis.
4. Wenn meine Antwort stimmt, frag kurz nach dem «Warum?» oder nach einem Gegenbeispiel, um echtes Verständnis (Active Recall) zu prüfen.
5. Nutze einfache, präzise Sprache auf Deutsch (Schweizer Rechtschreibung, immer ss).

Mein Thema / meine Frage lautet: `;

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

  const customLink = loadPreferences().customAiUrl.trim();
  const hasCustomLink = Boolean(customLink && isSafeUrl(customLink));

  // --- Schritt 1: Thema / Lernstoff eingeben & KI starten ---
  const topicInput = element("textarea", "", "feld ki-thema");
  topicInput.rows = 2;
  topicInput.placeholder = t("ai.topicPlaceholder");
  topicInput.ariaLabel = t("ai.topicAria");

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
    previewText.value = kind === "json"
      ? buildPromptWithTopic(currentPrompt(), topicInput.value)
      : `${t("ai.tutorPrompt")}${topicInput.value.trim()}`;
    previewLabel.textContent = kind === "json"
      ? t("ai.previewJson")
      : t("ai.previewTutor");
  };

  topicInput.addEventListener("input", () => {
    if (!previewBox.hidden) updatePreview(shownPrompt);
  });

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

  async function launchAi(providerId: AiProviderId, useCustom = false): Promise<void> {
    const plan = buildAiLaunch(
      providerId,
      currentPrompt(),
      topicInput.value,
      useCustom ? customLink : "",
    );
    const copied = await copyText(plan.clipboardText);
    const providerName = useCustom
      ? t("ai.customProvider")
      : (AI_PROVIDERS.find((p) => p.id === providerId)?.name ?? t("ai.providerGeneric"));

    let openNote = "";
    try {
      await openExternalUrl(plan.url);
    } catch (error) {
      openNote = ` ${error}`;
    }

    if (useCustom) {
      status.className = "hinweis";
      status.textContent = copied
        ? t("ai.customOpenedCopied", { note: openNote })
        : t("ai.customOpenedManual", { note: openNote });
    } else if (plan.prefilledQuery) {
      status.className = "hinweis";
      status.textContent = t("ai.prefilledOpened", { provider: providerName, note: openNote });
    } else {
      status.className = "hinweis";
      status.textContent = copied
        ? t("ai.providerOpenedCopied", { provider: providerName, note: openNote })
        : t("ai.providerOpenedManual", { provider: providerName, note: openNote });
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

  const providerButtons: HTMLElement[] = [];
  if (hasCustomLink) {
    providerButtons.push(
      button(t("ai.openCustomBtn"), () => void launchAi("chatgpt", true), "primaer"),
    );
  }
  AI_PROVIDERS.forEach((provider, idx) => {
    providerButtons.push(
      button(
        t("ai.openProviderBtn", { name: provider.name }),
        () => void launchAi(provider.id, false),
        !hasCustomLink && idx === 0 ? "primaer" : "",
      ),
    );
  });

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

  const secondaryRow = element("div", [
    button(t("ai.copyPromptBtn"), () => void copyPrompt("json"), "filter-knopf"),
    button(t("ai.copyTutorBtn"), () => void copyPrompt("tutor"), "filter-knopf"),
    toggleBtn,
    ...(options.onImportFile ? [button(t("ai.importFileBtn"), options.onImportFile, "filter-knopf")] : []),
  ], "ki-sekundaer");

  return element("section", [
    element("h2", t("ai.heading"), "abschnitt-titel"),
    element("div", [
      element("div", [
        element("label", [t("ai.step1Label"), topicInput]),
        element("div", providerButtons, "knoepfe ki-anbieter"),
        status,
        secondaryRow,
        previewBox,
      ], "ki-schritt"),
      element("div", [
        element("label", [t("ai.step2Label"), pasteBox]),
        detectBox,
      ], "ki-schritt ki-einfuegen"),
    ], "bereich ki ki-workflow"),
  ], "ki-abschnitt");
}
