# AGENTS.md – Regeln für alle KI-Agenten (Claude Code, Gemini Antigravity)

## Projekt
Name: **Amky** (Logo: ein Pfau, folgt später).
Offline-Lern-App (Demo): Lernkarten und Quiz aus importierten JSON-Dateien.
Ein Nutzer, kein Login. Oberfläche auf Deutsch, Fachbegriffe auf Englisch.

## Technik
- Desktop: Tauri 2 (Windows, Ubuntu, Kali). iPhone: dieselbe Oberfläche als PWA.
- Frontend: HTML, CSS, TypeScript. Kein schweres Framework.
- Bibliotheken: ts-fsrs, KaTeX, highlight.js. Neue Abhängigkeiten nur nach Rückfrage.
- Muss flüssig auf 8 GB RAM laufen. Ziel: unter 150 MB RAM im Betrieb.
- Lernen funktioniert vollständig offline.

## Daten
- Alle Daten als sichtbare JSON-Dateien im Ordner `LernApp/`:
  - `inhalte/<Thema>/<Unterthema>/<Kapitel>.json`
  - `bilder/`
  - `fortschritt/<Gerätename>.json` (jedes Gerät schreibt nur seine eigene Datei)
  - `import/`
- Synchronisation über Syncthing. Nie dieselbe Datei von zwei Geräten aus schreiben.

## Importformat (lernapp-v1)
```json
{
  "format": "lernapp-v1",
  "topic": "Bash",
  "subtopic": "Dateien",
  "chapter": "Grundbefehle",
  "cards": [
    { "id": "bash-001", "front": "Welcher Befehl listet Dateien auf?", "back": "ls" }
  ],
  "quiz": [
    { "id": "bash-q001", "type": "typing", "question": "Befehl für das aktuelle Verzeichnis?", "answer": "pwd" },
    { "id": "bash-q002", "type": "choice", "question": "Welche Befehle löschen Dateien?",
      "options": ["rm", "ls", "unlink", "cd"], "correct": [0, 2] }
  ]
}
```
- Jede `id` ist eindeutig und ändert sich nie.
- Rückseite (`back`) enthält nur die Antwort, keine Erklärung.
- Formeln in KaTeX zwischen `$…$`, Code in Markdown-Backticks, Bilder als Pfad in `bilder/`.
- `choice`: genau 4 Optionen, eine oder mehrere richtig.

## Verhalten der App
- Karten: Bewertung „gewusst" / „nicht gewusst", Wiederholung mit FSRS, beide Richtungen abfragbar.
- Quiz: Tippantwort exakt 1:1 (Gross-/Kleinschreibung zählt), nur Leerzeichen am Anfang/Ende ignorieren.
- Auswertung erst am Ende, ohne Erklärungen, ohne Zeitlimit, Reihenfolge nicht gemischt.
- Quizlänge wählbar: 10, 20, alle.
- Punkte: 1 Punkt pro richtige Antwort. Statistiken: Trefferquote, Lernzeit, Serie.
- Design: hell und dunkel (folgt System), schlicht, wenige Animationen.
- Tastenkürzel: Leertaste = umdrehen, 1 = nicht gewusst, 2 = gewusst, Enter = absenden.

## Aufgabenteilung
- Claude Code: Architektur, Hauptcode, Datenformat, diese Datei pflegen.
- Gemini Antigravity: App im Browser testen, Code prüfen, Lerninhalte im Format lernapp-v1 erstellen.
- Änderungen an Datenformat oder Architektur nur nach Absprache mit Amar.

## Arbeitsweise
- Kleine, nachvollziehbare Commits mit klarer Beschreibung.
- Vor dem Commit: App starten und prüfen, dass Import, Karten und Quiz funktionieren.
- Nicht in der Demo: Minispiele, Tipptraining, Erinnerungen, Tags, Karten in der App bearbeiten.
