// Bereich „Mit KI lernen“ der Startseite: Kurzanleitung und Prompt. Der Prompt steht in design/ki-anleitung.md.
import guide from "../design/ki-anleitung.md?raw";
import { button, element } from "./dom.ts";

/** Der Codeblock der Anleitung, auch mit Windows-Zeilenenden */
const PROMPT = guide.replaceAll("\r\n", "\n").split(/^```\n/m)[1].trim();

const STEPS: [title: string, text: string][] = [
  ["Prompt kopieren", " (Knopf unten)."],
  ["In eine KI deiner Wahl (z. B. ChatGPT, Claude, Gemini) einfügen", " und dein Thema dazuschreiben, z. B. «Logikgatter», oder deinen Lernstoff einfügen."],
  ["Lerndatei speichern", " (die .json-Datei aus der Antwort) und in Amky auf «Importieren» klicken. Kann die KI keine Datei erstellen, kopiere den JSON-Text in eine Textdatei und speichere sie mit der Endung .json."],
  ["Audio (optional):", " Den Sprechtext aus der Antwort in Google AI Studio (Text-to-Speech) einfügen, die Audiodatei speichern und beim Kapitel unter «Bearbeiten» hinzufügen."],
];

export function aiGuide(): HTMLElement {
  const text = element("textarea", PROMPT, "feld");
  text.readOnly = true;
  text.rows = 12;
  text.ariaLabel = "Prompt";
  const preview = element("details", [element("summary", "Prompt ansehen"), text]);
  const status = element("p", "", "hinweis");
  status.role = "status";

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(PROMPT);
    } catch {
      // Nicht jede WebView erlaubt die Zwischenablage. Dann über die Markierung, notfalls kopiert man selbst.
      preview.open = true;
      text.select();
      if (!document.execCommand("copy")) {
        status.textContent = "Kopieren nicht möglich. Der Prompt ist markiert, kopiere ihn von Hand.";
        return;
      }
    }
    status.textContent = "Prompt kopiert.";
  }

  return element("section", [
    element("h2", "Mit KI lernen"),
    element("ol", STEPS.map(([title, rest]) => element("li", [element("strong", title), rest])), "schritte"),
    element("div", [button("Prompt kopieren", () => void copy(), "primaer")], "knoepfe"),
    status,
    preview,
  ], "bereich ki");
}
