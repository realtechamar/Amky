// Bereich „Mit KI erstellen“ (v1.1 schneller Workflow ohne API-Schlüssel):
// 1. Thema oder Lernstoff eingeben -> ChatGPT, Claude, Gemini oder eigenen KI-Link öffnen (Prompt wird kopiert).
// 2. KI-Antwort ins grosse Feld einfügen -> automatische JSON-Erkennung & Prüfung über format.ts -> Direkt-Import.
// Enthält zusätzlich den sokratischen KI-Tutor-Prompt zum Verstehen ohne Abschreiben.
import guide from "../design/ki-anleitung.md?raw";
import {
  AI_PROVIDERS,
  buildAiLaunch,
  buildPromptWithTopic,
  parseAiResponse,
  type AiProviderId,
} from "./ai-workflow.ts";
import { button, element, plural } from "./dom.ts";
import type { Chapter } from "./format.ts";
import { isSafeUrl } from "./material.ts";
import { loadPreferences } from "./preferences.ts";
import { openExternalUrl } from "./storage.ts";

/** Der Codeblock der Anleitung, auch mit Windows-Zeilenenden */
const PROMPT = guide.replaceAll("\r\n", "\n").split(/^```\n/m)[1].trim();

/** Sokratischer Tutor-Prompt: gibt Denkimpulse statt fertiger Lösungen (Scaffolding + Active Recall). */
export const SOCRATIC_TUTOR_PROMPT = `Du bist mein sokratischer Lerncoach. Hilf mir, das folgende Thema wirklich selbst zu verstehen – ohne mir einfach fertige Lösungen vorzukauen.

Regeln:
1. Gib NIE sofort die vollständige Lösung oder Endantwort.
2. Stelle immer nur EINE kurze, gezielte Leitfrage pro Nachricht und warte auf meinen eigenen Versuch.
3. Wenn ich feststecke, gib zuerst einen kleinen Denkanstoss (Scaffolding), erst nach 2 Versuchen einen klareren Hinweis.
4. Wenn meine Antwort stimmt, frag kurz nach dem «Warum?» oder nach einem Gegenbeispiel, um echtes Verständnis (Active Recall) zu prüfen.
5. Nutze einfache, präzise Sprache auf Deutsch (Schweizer Rechtschreibung mit ss statt ß).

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
  topicInput.placeholder = "Thema oder Lernstoff eingeben, z. B. «Logikgatter» oder eigene Notizen …";
  topicInput.ariaLabel = "Thema oder Lernstoff für die KI";

  const status = element("p", "", "hinweis");
  status.role = "status";

  const previewText = element("textarea", PROMPT, "feld");
  previewText.readOnly = true;
  previewText.rows = 11;
  previewText.ariaLabel = "Prompt-Vorschau";

  const previewLabel = element("p", "Lerndatei-Prompt (lernapp-v1)", "hinweis");
  const previewBox = element("div", [], "ki-vorschau");
  previewBox.hidden = true;

  const updatePreview = (kind: "json" | "tutor") => {
    shownPrompt = kind;
    previewText.value = kind === "json"
      ? buildPromptWithTopic(PROMPT, topicInput.value)
      : `${SOCRATIC_TUTOR_PROMPT}${topicInput.value.trim()}`;
    previewLabel.textContent = kind === "json"
      ? "Lerndatei-Prompt (lernapp-v1)"
      : "Sokratischer KI-Tutor-Prompt (stellt Leitfragen statt fertiger Lösungen)";
  };

  topicInput.addEventListener("input", () => {
    if (!previewBox.hidden) updatePreview(shownPrompt);
  });

  const toggleBtn = button("Prompt ansehen", () => {
    updatePreview(shownPrompt);
    previewBox.hidden = !previewBox.hidden;
    toggleBtn.textContent = previewBox.hidden ? "Prompt ansehen" : "Prompt ausblenden";
    toggleBtn.ariaExpanded = String(!previewBox.hidden);
  }, "filter-knopf");
  toggleBtn.ariaExpanded = "false";

  const switchPreviewBtn = button("Anderen Prompt anzeigen", () => {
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
      toggleBtn.textContent = "Prompt ausblenden";
      toggleBtn.ariaExpanded = "true";
      previewText.value = content;
      previewText.select();
      return document.execCommand("copy");
    }
  }

  async function launchAi(providerId: AiProviderId, useCustom = false): Promise<void> {
    const plan = buildAiLaunch(
      providerId,
      PROMPT,
      topicInput.value,
      useCustom ? customLink : "",
    );
    const copied = await copyText(plan.clipboardText);
    const providerName = useCustom
      ? "Eigene KI"
      : (AI_PROVIDERS.find((p) => p.id === providerId)?.name ?? "KI");

    let openNote = "";
    try {
      await openExternalUrl(plan.url);
    } catch (error) {
      openNote = ` ${error}`;
    }

    if (useCustom) {
      status.className = "hinweis";
      status.textContent = copied
        ? `Thema kopiert & deinen KI-Link geöffnet.${openNote}`
        : `Eigenen KI-Link geöffnet – kopiere dein Thema von Hand.${openNote}`;
    } else if (plan.prefilledQuery) {
      status.className = "hinweis";
      status.textContent = `Prompt kopiert & ${providerName} direkt mit deinem Thema geöffnet.${openNote}`;
    } else {
      status.className = "hinweis";
      status.textContent = copied
        ? `Prompt kopiert & ${providerName} geöffnet – dort einfach einfügen (Strg+V).${openNote}`
        : `${providerName} geöffnet – der Prompt ist unten markiert, kopiere ihn von Hand.${openNote}`;
    }
  }

  async function copyPrompt(kind: "json" | "tutor"): Promise<void> {
    updatePreview(kind);
    const ok = await copyText(previewText.value);
    status.className = "hinweis";
    if (!ok) {
      status.textContent = "Kopieren nicht möglich. Der Prompt ist markiert, kopiere ihn von Hand.";
      return;
    }
    status.textContent = kind === "json"
      ? "Prompt kopiert – in eine KI deiner Wahl einfügen."
      : "Sokratischer KI-Tutor-Prompt kopiert – stellt Leitfragen statt fertiger Lösungen.";
  }

  const providerButtons: HTMLElement[] = [];
  if (hasCustomLink) {
    providerButtons.push(
      button("Eigene KI öffnen (Thema kopieren)", () => void launchAi("chatgpt", true), "primaer"),
    );
  }
  AI_PROVIDERS.forEach((provider, idx) => {
    providerButtons.push(
      button(
        `${provider.name} öffnen`,
        () => void launchAi(provider.id, false),
        !hasCustomLink && idx === 0 ? "primaer" : "",
      ),
    );
  });

  // --- Schritt 2: KI-Antwort hier einfügen -> automatische JSON-Erkennung & Import ---
  const pasteBox = element("textarea", "", "feld ki-antwort");
  pasteBox.rows = 4;
  pasteBox.placeholder = "KI-Antwort hier einfügen (Strg+V oder lange drücken → Einfügen) …";
  pasteBox.ariaLabel = "KI-Antwort hier einfügen";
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
        element("strong", "Noch keine gültige Lerndatei erkannt:"),
        element("ul", result.errors.slice(0, 4).map((err) => element("li", err))),
      );
      return;
    }

    recognized = { chapter: result.chapter, json: result.json };
    const { chapter } = result;
    const summaryParts = [
      plural(chapter.cards.length, "Karte", "Karten"),
      plural(chapter.quiz.length, "Quizfrage", "Quizfragen"),
      ...(chapter.typing?.length ? [plural(chapter.typing.length, "Tippzeile", "Tippzeilen")] : []),
      ...(chapter.script ? ["Sprechtext"] : []),
    ];

    const importNowBtn = button("Importieren", () => {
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
        element("strong", `Thema erkannt: ${chapter.topic} › ${chapter.chapter}`),
        element("span", summaryParts.join(" · "), "kachel-info"),
      ], "ki-erkannt-text"),
      importNowBtn,
    );
  };

  pasteBox.addEventListener("input", evaluatePaste);

  const secondaryRow = element("div", [
    button("Prompt kopieren", () => void copyPrompt("json"), "filter-knopf"),
    button("KI-Tutor-Prompt kopieren", () => void copyPrompt("tutor"), "filter-knopf"),
    toggleBtn,
    ...(options.onImportFile ? [button("Datei importieren", options.onImportFile, "filter-knopf")] : []),
  ], "ki-sekundaer");

  return element("section", [
    element("h2", "Mit KI erstellen", "abschnitt-titel"),
    element("div", [
      element("div", [
        element("label", ["1. Thema oder Lernstoff eingeben", topicInput]),
        element("div", providerButtons, "knoepfe ki-anbieter"),
        status,
        secondaryRow,
        previewBox,
      ], "ki-schritt"),
      element("div", [
        element("label", ["2. KI-Antwort hier einfügen", pasteBox]),
        detectBox,
      ], "ki-schritt ki-einfuegen"),
    ], "bereich ki ki-workflow"),
  ], "ki-abschnitt");
}
