# KI + Amky: Anleitung und Prompt für die Startseite

Dieser Text kommt auf die Startseite (Abschnitt «Mit KI lernen»). Der Prompt unten bekommt einen Knopf «Prompt kopieren».

## Kurzanleitung (so auf der Startseite anzeigen)

1. **Prompt kopieren** (Knopf unten).
2. **In eine KI deiner Wahl (z. B. ChatGPT, Claude, Gemini) einfügen** und dein Thema dazuschreiben, z. B. «Logikgatter» oder deinen Lernstoff einfügen.
3. **Lerndatei speichern** (die .json-Datei aus der Antwort) und in Amky auf **«Importieren»** klicken. Kann die KI keine Datei erstellen, kopiere den JSON-Text in eine Textdatei und speichere sie mit der Endung .json.
4. **Audio (optional):** Den Sprechtext aus der Antwort in **Google AI Studio** (Text-to-Speech) einfügen, die Audiodatei speichern und beim Kapitel importieren.

## Prompt (zum Kopieren)

```
Erstelle mir Lerninhalte für meine Lern-App Amky.

THEMA: [hier dein Thema oder deinen Lernstoff einfügen]

1) LERNDATEI im Format lernapp-v1 (gültiges JSON, als Datei zum Herunterladen):
{
  "format": "lernapp-v1",
  "topic": "Hauptthema, z. B. Digitaltechnik",
  "subtopic": "Unterthema, z. B. Logikgatter",
  "chapter": "Kapitel, z. B. Grundgatter",
  "cards": [
    { "id": "kuerzel-001", "front": "Frage", "back": "kurze Antwort" }
  ],
  "quiz": [
    { "id": "kuerzel-q001", "type": "typing", "question": "Frage mit genau einer Antwort", "answer": "Antwort" },
    { "id": "kuerzel-q002", "type": "choice", "question": "Frage", "options": ["A", "B", "C", "D"], "correct": [0, 2] }
  ]
}
Regeln:
- Etwa 15 Karten und 10 Quizfragen, von einfach zu schwierig, nur fachlich gesicherte Inhalte.
- Jede id ist eindeutig (Kürzel aus Unterthema und Kapitel plus Nummer, Quiz mit "q").
- back: nur die Antwort, kurz, ohne Erklärung.
- typing: nur Fragen mit genau einer eindeutigen Antwort (wird 1:1 verglichen).
- choice: genau 4 Optionen, eine oder mehrere richtig, correct zählt ab 0.
- Formeln in KaTeX zwischen $…$, Code in Backticks.
- Dateiname: subtopic-chapter.json in Kleinbuchstaben.

2) SPRECHTEXT für ein Audio (3 bis 5 Minuten):
- Erkläre das Kapitel verständlich, als würdest du es jemandem vorlesen.
- Nur Fliesstext, keine Aufzählungszeichen, keine Formeln in Zeichen (schreib sie aus).
- Gib ihn separat aus, damit ich ihn in Google AI Studio vorlesen lassen kann.
```
