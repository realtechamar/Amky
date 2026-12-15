# KI + Amky: Schneller KI-Workflow & Prompt (v1.1)

Dieser Prompt wird von Amky unter «Mit KI erstellen» automatisch mit dem eingegebenen Thema kombiniert und kopiert.

## Prompt (zum Kopieren)

```
Erstelle mir eine fertige Lerndatei für meine Lern-App Amky. Stelle KEINE Rückfragen und gib ausschliesslich GENAU EINEN gültigen JSON-Codeblock im Format lernapp-v1 aus (keinen zusätzlichen Text ausserhalb des Codeblocks).

THEMA / LERNSTOFF: [hier dein Thema oder deinen Lernstoff einfügen]

JSON-Schema (lernapp-v1):
{
  "format": "lernapp-v1",
  "topic": "Hauptthema, z. B. Digitaltechnik",
  "subtopic": "Unterthema, z. B. Logikgatter",
  "chapter": "Kapitel, z. B. Grundgatter",
  "cards": [
    { "id": "kuerzel-001", "front": "Präzise Frage oder Begriff", "back": "Kurze Antwort" }
  ],
  "quiz": [
    { "id": "kuerzel-q001", "type": "typing", "question": "Frage mit genau einer eindeutigen Antwort", "answer": "Antwort" },
    { "id": "kuerzel-q002", "type": "choice", "question": "Auswahlfrage", "options": ["A", "B", "C", "D"], "correct": [0, 2] }
  ],
  "typing": [
    "DNS = Domain Name System",
    "VM = virtuelle Maschine"
  ],
  "script": "Zusammenhängender Sprechtext (3 bis 5 Minuten) als Fliesstext ohne Aufzählungen …"
}

Regeln:
- Nur fachlich gesicherte Inhalte, auf Deutsch (Schweizer Rechtschreibung mit ss statt ß).
- cards: ca. 20 Karten von einfach zu schwierig. back ist kurz (nur die Antwort, keine lange Erklärung).
- quiz: ca. 10 Fragen (Mix aus typing und choice). typing nur bei genau einer eindeutigen Antwort (wird 1:1 verglichen). choice hat immer genau 4 Optionen, correct zählt ab 0 (eine oder mehrere richtig).
- typing: 10 bis 15 kurze Definitionen, Merksätze oder Befehle zum Abtippen, jede Zeile höchstens 120 Zeichen.
- script: 3 bis 5 Minuten verständlicher Sprechtext als reiner Fliesstext (höchstens 8000 Zeichen), keine Aufzählungszeichen, Formeln als Wörter ausschreiben, damit man ihn gut vorlesen oder in Google AI Studio vertonen kann.
- Jede id in cards und quiz ist eindeutig (Kürzel aus Unterthema und Kapitel plus Nummer, Quiz mit "q").
- Formeln in cards/quiz als KaTeX zwischen $…$, Code in Backticks.
```
