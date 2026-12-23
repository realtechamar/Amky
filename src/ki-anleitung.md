# KI + Amky: Schneller KI-Workflow & Prompt (Deutsch)

Dieser Prompt wird von Amky unter «Mit KI erstellen» kopiert, wenn Deutsch gewählt ist. Er bezieht sich auf den Stoff aus dem aktuellen KI-Chat.

## Prompt (zum Kopieren)

```
Du bist ein erfahrener Fachdidaktiker und Lernpsychologe. Erstelle eine hochwertig durchdachte Lerndatei im Format lernapp-v1 für die Offline-Lern-App Amky.

THEMA / LERNSTOFF: Nutze ausschliesslich den Stoff, den wir in diesem Chat zusammen erarbeitet oder gelernt haben.

ARBEITSSCHRITTE (denke Schritt 1 still im Kopf durch – gib am Ende AUSSCHLIESSLICH den fertigen JSON-Codeblock aus, keinen Text davor oder danach, keine Rückfragen):
1. Didaktisch planen (intern):
   - Bestimme die 4 bis 6 wichtigsten Lernziele für echtes Verständnis (nicht nur Auswendiglernen).
   - Ordne den Stoff logisch vom Fundament zur Anwendung (einfach → mittel → anspruchsvoll).
   - Plane gezielte Verständnisfragen (Warum? Wann? Was passiert, wenn …?), Merkhilfen und typische Denkfehler/Verwechslungen ein.
   - Prüfe jede Aussage auf fachliche Korrektheit; erfinde nichts.
2. Als genau EINEN gültigen JSON-Codeblock (`lernapp-v1`) ausgeben:

{
  "format": "lernapp-v1",
  "topic": "Hauptthema",
  "subtopic": "Unterthema",
  "chapter": "Kapitel",
  "cards": [
    { "id": "kuerzel-001", "front": "Klare Frage oder Begriff", "back": "Präzise, kurze Antwort" }
  ],
  "quiz": [
    { "id": "kuerzel-q001", "type": "typing", "question": "Eindeutige Frage (genau eine kurze Antwort)", "answer": "Antwort" },
    { "id": "kuerzel-q002", "type": "choice", "question": "Verständnis- oder Fehlererkennungsfrage", "options": ["A", "B", "C", "D"], "correct": [0, 2] }
  ],
  "typing": [
    "Kurzer Merksatz, Merkhilfe, Befehl oder Formel = Bedeutung"
  ],
  "script": "Zusammenhängender Sprechtext (3–5 Min.) als reiner Fliesstext ohne Aufzählungen …"
}

QUALITÄTSREGELN:
- Sprache: klares, einfaches Deutsch (Schweizer Rechtschreibung, immer ss statt Eszett).
- cards (18–22 Karten): Vom Grundbegriff zur Anwendung; je 1 klarer Gedanke pro Karte; mindestens 3 Verständnisfragen («Warum …?» / «Unterschied zwischen …?»), mindestens 2 Karten zu typischen Fehlern/Fallstricken.
- back: immer kurz und direkt (nur die reine Antwort für schnelles Active Recall und Tippen). KEINE Merkhilfen oder Klammerzusätze in der Rückseite; Merkhilfen stattdessen als eigene Karte oder als Zeile im Feld "typing".
- quiz (10–12 Fragen): Mix aus typing (eindeutige Kurzantwort) und choice (immer genau 4 plausible Optionen inkl. typischer Fehlvorstellungen, correct zählt ab 0, eine oder mehrere Antworten richtig).
- typing (10–15 Zeilen): Zentrale Definitionen, Befehle, Merksätze oder Merkhilfen, je höchstens 120 Zeichen.
- script (höchstens 8000 Zeichen): Verständlicher Hör-Erklärtext im logischen Aufbau mit Alltagsbeispiel und kurzer Zusammenfassung am Ende; reiner Fliesstext, keine Listen, Formeln als Wörter ausschreiben.
- IDs: eindeutig in der ganzen Datei (Kürzel + Nummer, Quiz mit "q"). Formeln in cards/quiz mit KaTeX zwischen $…$, Code in Backticks.
```
