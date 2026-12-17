// Info-Seite (Layout v2): Erste Schritte, Lernmethoden/FSRS, Prüfung/Active Recall, Pomodoro,
// Warm-up, Bibliothek, KI-Erstellung & sokratischer Tutor, Datenschutz, Backups, Tastenkürzel & Lizenzen.
import pkg from "../package.json";
import { button, element, pageTitle } from "./dom.ts";
import { errorLogSection } from "./error-log.ts";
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
      "Amky ist eine schlanke, moderne Offline-Lern-App ohne Konto, ohne Werbung und ohne Cloud. " +
        "Du lernst deine eigenen Themen mit Karteikarten (FSRS-6 & Active Recall), Quiz, Prüfungsmodus, Pomodoro-Timer, Audio und kurzen Spielen – komplett offline.",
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
      element("li", "Lernmethode wählen (Karteikarten, Quiz, Prüfung, Mix, Audio, Memory, Lückentext, Tippen, Ranked oder Pomodoro)."),
      element("li", "Optional oben rechts den Fokus-Timer (◷) starten oder unter «Fortschritt» Tagesziel & Prüfungsdaten festlegen."),
    ], "schritte"),
  ], "bereich");

  const learning = element("section", [
    element("h2", "Wie lerne ich?"),
    element("ul", [
      element("li", [
        element("strong", "Karteikarten (FSRS-6 & Active Recall): "),
        "Optional tippst du die Antwort vor dem Aufdecken aktiv ein und erhältst sofort einen Vergleich. " +
          "FSRS plant den nächsten Termin nach deiner gewählten Ziel-Behaltensquote (empfohlen 85–90 %). " +
          "Nicht gewusste Karten kommen nach 3–5 Karten wieder; für den Lernplan zählt nur die erste Bewertung pro Karte und Tag.",
      ]),
      element("li", [
        element("strong", "Prüfungsmodus: "),
        "Realistische Klausur-Simulation mit Zeitlimit und Fragen-Navigator ohne Zwischen-Hinweise. " +
          "Falsche Karten werden automatisch für deine nächste Karteikarten-Runde vorgemerkt.",
      ]),
      element("li", [
        element("strong", "Tippen: "),
        "Kurze Definitionen und Merksätze Zeichen für Zeichen abtippen (wie keybr) mit Live-WPM, Genauigkeit und Fehlerzeilen-Wiederholung. Fliesst nicht in FSRS ein.",
      ]),
      element("li", [
        element("strong", "Pomodoro-Fokus-Timer (◷): "),
        "Jederzeit oben in der Leiste erreichbar mit Profilen (25/5, 15/3, 50/10), Fortschrittsbalken, " +
          "aktiven Pausentipps und optionalem sanften Phasen-Ton.",
      ]),
      element("li", [
        element("strong", "Beherrschung: "),
        "Neu (noch nie gelernt) · Lernen (Stabilität unter 7 Tagen) · Sicher (7–30 Tage) · Gemeistert (über 30 Tage).",
      ]),
      element("li", [
        element("strong", "Warm-up & Aufholmodus: "),
        "Das optionale 2-Minuten-Warm-up (Gedanken-Parkplatz, Karten von gestern + Stroop, Kopfrechnen oder Schulte 5×5) " +
          "bringt dich ohne Einfluss auf FSRS in den Fokus. Bei Rückstand hilft der Aufholmodus unter «Fortschritt».",
      ]),
      element("li", [
        element("strong", "Bibliothek: "),
        "Unterlagen (PDF, Word, Fotos, Audios, YouTube-/Web-Links, Notizen) in Ordnern sammeln; PDF, Foto, Audio und Notiz öffnen direkt in Amky.",
      ]),
    ]),
  ], "bereich");

  const ai = element("section", [
    element("h2", "Inhalte mit KI erstellen & verstehen"),
    element(
      "p",
      "Unter «Start» oder «Erstellen / Import» tippst du dein Thema ein, öffnest ChatGPT, Claude, Gemini oder deinen eigenen KI-Link " +
        "und fügst die KI-Antwort einfach ein – Amky erkennt das JSON automatisch und prüft es vor dem Import. " +
        "Zusätzlich gibt es einen sokratischen KI-Tutor-Prompt für gezielte Rückfragen.",
    ),
    element("p", "Du kannst Themen auch jederzeit ohne KI von Hand im Editor anlegen und bearbeiten.", "hinweis"),
  ], "bereich");

  const privacy = element("section", [
    element("h2", "Datenordner & Datenschutz"),
    element(
      "p",
      "Alle Daten bleiben ausschliesslich auf deinem Gerät – Amky sendet nichts an einen Server und nutzt kein Tracking.",
    ),
    element("ul", [
      element("li", [
        element("strong", "Desktop & Android: "),
        "Sichtbare JSON-Dateien im Ordner «LernApp/» (in den Einstellungen änderbar), absturzsicher geschrieben. " +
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
          "(die letzten 14 Backups bleiben erhalten). Vor jedem Wiederherstellen wird zuerst ein Sicherheits-Backup erstellt.",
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
      element("li", [element("kbd", "1"), " / ", element("kbd", "2"), " – Nochmal / Gut (bei 4 Stufen & Auswahl: 1–4)"]),
      element("li", [element("kbd", "←"), " / ", element("kbd", "→"), " – In der Karten-Vorschau blättern"]),
      element("li", [element("kbd", "Enter"), " – Active-Recall-Antwort, Quiz oder Lückentext prüfen"]),
      element("li", [element("kbd", "Esc"), " – Vollbild-Lernmodus, Suche oder Menüs schliessen"]),
    ]),
  ], "bereich");

  const licenses = element("section", [
    element("h2", "Open-Source- & Schriftlizenzen"),
    element("p", "Copyright (C) 2026 realtechamar. Amky ist freie Software unter der GNU GPL v3 (GPL-3.0-only)."),
    element("p", "Amky nutzt freie Open-Source-Komponenten und lokal gebündelte Schriftarten (keine externen CDNs).", "hinweis"),
    element("details", [
      element("summary", "Verwendete Lizenzen anzeigen"),
      element("ul", [
        element("li", [
          element("strong", "Ubuntu Font Family: "),
          "Copyright © Canonical Ltd. – lizenziert unter der Ubuntu Font Licence 1.0.",
        ]),
        element("li", [
          element("strong", "ts-fsrs (FSRS-6 Spaced Repetition): "),
          "MIT-Lizenz (Open Spaced Repetition).",
        ]),
        element("li", [
          element("strong", "Tauri: "),
          "Apache-2.0 / MIT-Lizenz.",
        ]),
        element("li", [
          element("strong", "KaTeX (Formeln): "),
          "MIT-Lizenz.",
        ]),
        element("li", [
          element("strong", "highlight.js (Code-Hervorhebung): "),
          "BSD-3-Clause-Lizenz.",
        ]),
        element("li", [
          element("strong", "fflate (ZIP-Export & -Import): "),
          "MIT-Lizenz.",
        ]),
      ]),
    ]),
  ], "bereich ki");

  showPage([
    pageTitle("Anleitung, Datenschutz, Tastenkürzel & Lizenzen", "Info"),
    element("div", [intro, firstSteps, learning, ai, privacy, backups, shortcuts, errorLogSection(pkg.version), licenses], "bereiche"),
  ], null, undefined, { nav: "info" });
}
