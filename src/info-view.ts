// Info-Seite (Layout v2): Erste Schritte, Lernmethoden/FSRS, Warm-up/Prüfungsplan, Bibliothek,
// KI-Erstellung, Daten/Datenschutz, Backups/Export, Tastenkürzel und App-Version.
import pkg from "../package.json";
import { button, element, pageTitle } from "./dom.ts";
import { showPage } from "./shell.ts";

interface InfoActions {
  openCreate: () => void;
  openSettings: () => void;
}

export function showInfo(actions: InfoActions): void {
  const intro = element("section", [
    element("h2", "Was ist Amky?"),
    element(
      "p",
      "Amky ist eine schlanke Offline-Lern-App ohne Konto, ohne Werbung und ohne Cloud. " +
        "Du lernst deine eigenen Themen mit Karteikarten, Quiz, Audio und kurzen Spielen – komplett offline.",
    ),
    element("p", `Installierte Version: ${pkg.version}`, "hinweis"),
    element("div", [
      button("Erstellen / Import öffnen", actions.openCreate, "primaer"),
      button("Einstellungen", actions.openSettings),
    ], "knoepfe"),
  ], "bereich");

  const firstSteps = element("section", [
    element("h2", "Erste Schritte"),
    element("ol", [
      element("li", "Unter «Erstellen / Import» ein Thema von Hand anlegen oder eine .json-/.zip-Lerndatei importieren."),
      element("li", "Auf «Start» ein Thema öffnen – Themen mit fälligen Karten stehen immer ganz oben."),
      element("li", "Lernmethode wählen (Karteikarten, Quiz, Mix, Audio, Memory, Lückentext, Ranked oder Pomodoro)."),
      element("li", "Optional unter «Fortschritt» dein Tagesziel und Prüfungsdaten pro Thema festlegen."),
    ], "schritte"),
  ], "bereich");

  const learning = element("section", [
    element("h2", "Wie lerne ich?"),
    element("ul", [
      element("li", [
        element("strong", "Karteikarten (FSRS): "),
        "Antwort aufdecken und mit «Nochmal» oder «Gut» bewerten (optional 4 Stufen in den Einstellungen). " +
          "FSRS plant den nächsten Termin automatisch. Nicht gewusste Karten kommen nach 3–5 Karten in derselben Runde wieder; " +
          "für den Lernplan zählt nur die erste Bewertung pro Karte und Tag.",
      ]),
      element("li", [
        element("strong", "Beherrschung: "),
        "Neu (noch nie gelernt) · Lernen (Stabilität unter 7 Tagen) · Sicher (7–30 Tage) · Gemeistert (über 30 Tage).",
      ]),
      element("li", [
        element("strong", "Warm-up, Aufholmodus & Prüfungsplan: "),
        "Das optionale 2–3-Minuten-Warm-up ruft bis zu 5 Karten von gestern ab und startet ein kurzes Denkspiel (Stroop, " +
          "Kopfrechnen oder Schulte 5×5) ohne Einfluss auf FSRS. Bei Rückstand hilft der Aufholmodus unter «Fortschritt».",
      ]),
      element("li", [
        element("strong", "Bibliothek: "),
        "Unterlagen (PDF, Word, Fotos, Audios, YouTube-/Web-Links, Notizen) in Ordnern sammeln; PDF, Foto, Audio und Notiz öffnen direkt in Amky.",
      ]),
    ]),
  ], "bereich");

  const ai = element("section", [
    element("h2", "Inhalte mit KI erstellen"),
    element(
      "p",
      "Unter «Start» oder «Erstellen / Import» findest du den fertigen Prompt. Kopiere ihn in eine KI deiner Wahl " +
        "(z. B. ChatGPT, Claude, Gemini), nenne dein Thema und importiere die erhaltene .json-Datei direkt in Amky.",
    ),
    element("p", "Du kannst Themen auch jederzeit ohne KI von Hand im Editor anlegen und bearbeiten.", "hinweis"),
  ], "bereich");

  const privacy = element("section", [
    element("h2", "Datenordner & Datenschutz"),
    element(
      "p",
      "Alle Daten bleiben ausschliesslich auf deinem Gerät – Amky sendet nichts an einen Server.",
    ),
    element("ul", [
      element("li", [
        element("strong", "Desktop & Android: "),
        "Sichtbare JSON-Dateien im Ordner «LernApp/» (in den Einstellungen änderbar). " +
          "Jedes Gerät schreibt nur seine eigene Fortschrittsdatei – ideal für die Synchronisation über Syncthing.",
      ]),
      element("li", [
        element("strong", "iPhone (PWA): "),
        "Die Daten liegen lokal im Speicher der Home-Bildschirm-App. Bitte regelmässig exportieren.",
      ]),
    ]),
  ], "bereich");

  const backups = element("section", [
    element("h2", "Backups & Export"),
    element("ul", [
      element("li", [
        element("strong", "Automatische Backups: "),
        "Einmal täglich sichert Amky automatisch Inhalte und Fortschritt ausserhalb von «LernApp/» " +
          "(die letzten 14 Backups bleiben erhalten). In den Einstellungen kannst du sofort sichern oder wiederherstellen – " +
          "vor jedem Wiederherstellen wird automatisch zuerst ein Sicherheits-Backup erstellt.",
      ]),
      element("li", [
        element("strong", "Export: "),
        "Exportiere einzelne Kapitel, Themen oder alle Inhalte als wiederimportierbares Amky-ZIP (optional mit Audio) " +
          "oder als Anki-CSV (UTF-8, Semikolon).",
      ]),
    ]),
  ], "bereich");

  const shortcuts = element("section", [
    element("h2", "Tastenkürzel"),
    element("ul", [
      element("li", [element("kbd", "/"), " – Globale Suche öffnen (Themen, Kapitel, Karten, Material)"]),
      element("li", [element("kbd", "Leertaste"), " – Karte umdrehen / Antwort zeigen / Audio Play & Pause"]),
      element("li", [element("kbd", "1"), " / ", element("kbd", "2"), " – Nochmal / Gut (bei 4 Stufen: 1–4)"]),
      element("li", [element("kbd", "←"), " / ", element("kbd", "→"), " – In der Karten-Vorschau blättern"]),
      element("li", [element("kbd", "Enter"), " – Quiz-Antwort oder Lückentext absenden"]),
      element("li", [element("kbd", "Esc"), " – Vollbild-Lernmodus, Suche oder Menüs schliessen"]),
    ]),
  ], "bereich");

  showPage([
    pageTitle("Anleitung, Datenschutz & Tastenkürzel", "Info"),
    element("div", [intro, firstSteps, learning, ai, privacy, backups, shortcuts], "bereiche"),
  ], null, undefined, { nav: "info" });
}
