// Bereich „Mit KI lernen“: Kurzanleitung (4 Schritte), Lerndatei-Prompt aus design/ki-anleitung.md
// sowie ein sokratischer KI-Tutor-Prompt (verhindert passives Abschreiben und fördert Active Recall).
import guide from "../design/ki-anleitung.md?raw";
import { button, element } from "./dom.ts";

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

const STEPS: [title: string, text: string][] = [
  ["Prompt kopieren", " (Knopf «Prompt kopieren»)."],
  ["In eine KI deiner Wahl (z. B. ChatGPT, Claude, Gemini) einfügen", " und dein Thema dazuschreiben, z. B. «Logikgatter», oder deinen Lernstoff einfügen."],
  ["Lerndatei speichern", " (die .json-Datei aus der Antwort) und in Amky auf «Importieren» klicken. Kann die KI keine Datei erstellen, kopiere den JSON-Text in eine Textdatei und speichere sie mit der Endung .json."],
  ["Audio (optional):", " Den Sprechtext aus der Antwort in Google AI Studio (Text-to-Speech) einfügen, die Audiodatei speichern und beim Kapitel unter «Bearbeiten» hinzufügen."],
];

export function aiGuide(onImport?: () => void): HTMLElement {
  let shownPrompt: "json" | "tutor" = "json";

  const text = element("textarea", PROMPT, "feld");
  text.readOnly = true;
  text.rows = 12;
  text.ariaLabel = "Prompt";

  const previewLabel = element("p", "Lerndatei-Prompt (.json für Amky)", "hinweis");
  const previewBox = element("div", [previewLabel, text], "ki-vorschau");
  previewBox.hidden = true;

  const status = element("p", "", "hinweis");
  status.role = "status";

  const updatePreview = (kind: "json" | "tutor") => {
    shownPrompt = kind;
    text.value = kind === "json" ? PROMPT : SOCRATIC_TUTOR_PROMPT;
    previewLabel.textContent = kind === "json"
      ? "Lerndatei-Prompt (.json für Amky)"
      : "Sokratischer KI-Tutor-Prompt (stellt Leitfragen statt fertiger Lösungen)";
  };

  const toggleBtn = button("Prompt ansehen", () => {
    previewBox.hidden = !previewBox.hidden;
    toggleBtn.textContent = previewBox.hidden ? "Prompt ansehen" : "Prompt ausblenden";
    toggleBtn.ariaExpanded = String(!previewBox.hidden);
  }, "ki-knopf");
  toggleBtn.ariaExpanded = "false";

  async function copy(kind: "json" | "tutor"): Promise<void> {
    updatePreview(kind);
    const content = kind === "json" ? PROMPT : SOCRATIC_TUTOR_PROMPT;
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      // Nicht jede WebView erlaubt die Zwischenablage. Dann über die Markierung, notfalls kopiert man selbst.
      previewBox.hidden = false;
      toggleBtn.textContent = "Prompt ausblenden";
      toggleBtn.ariaExpanded = "true";
      text.select();
      if (!document.execCommand("copy")) {
        status.textContent = "Kopieren nicht möglich. Der Prompt ist markiert, kopiere ihn von Hand.";
        return;
      }
    }
    status.textContent = kind === "json"
      ? "Lerndatei-Prompt kopiert."
      : "KI-Tutor-Prompt (sokratisch) kopiert – in ChatGPT, Claude oder Gemini einfügen.";
  }

  const actions: HTMLElement[] = [
    button("Prompt kopieren", () => void copy("json"), "primaer ki-knopf"),
    button("KI-Tutor-Prompt kopieren", () => void copy("tutor"), "ki-knopf"),
    toggleBtn,
  ];
  if (onImport) {
    actions.push(button("Importieren", onImport, "ki-knopf"));
  }

  const steps = element(
    "ol",
    STEPS.map(([title, rest]) => element("li", [element("strong", title), rest])),
    "schritte",
  );

  const tutorHint = element(
    "p",
    "Tipp zum Verstehen: Mit dem sokratischen KI-Tutor-Prompt erklärt dir eine KI den Stoff über gezielte Rückfragen, statt einfach Lösungen zu verraten.",
    "hinweis",
  );

  // Ermöglicht schnellen Wechsel in der Vorschau zwischen beiden Prompts
  const switchPreviewBtn = button("Anderen Prompt anzeigen", () => {
    updatePreview(shownPrompt === "json" ? "tutor" : "json");
  }, "filter-knopf");
  previewBox.prepend(element("div", [previewLabel, switchPreviewBtn], "kopfzeile"));

  return element("section", [
    element("h2", "Mit KI lernen", "abschnitt-titel"),
    element("div", [
      element("div", [
        element("div", [steps, tutorHint]),
        element("div", actions, "ki-aktionen"),
      ], "ki-raster"),
      status,
      previewBox,
    ], "bereich ki"),
  ], "ki-abschnitt");
}
