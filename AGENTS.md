# AGENTS.md – Regeln für alle KI-Agenten (Claude Code, Gemini Antigravity)

## Projekt
Name: **Amky**. Logo: ein Pfau in 2D (flach, SVG), fertig in `design/` (drei Varianten).
Offline-Lern-App (Demo): Lernkarten, Quiz und Audio aus importierten Dateien.
Ein Nutzer, kein Login. Oberfläche auf Deutsch, Fachbegriffe auf Englisch.

## Technik
- Desktop: Tauri 2 (Windows, Ubuntu, Xubuntu). Android: ebenfalls Tauri 2. iPhone: dieselbe Oberfläche als PWA.
- Frontend: HTML, CSS, TypeScript. Kein schweres Framework.
- Bibliotheken: ts-fsrs, KaTeX, highlight.js. Neue Abhängigkeiten nur nach Rückfrage.
- Muss flüssig auf 8 GB RAM laufen. Ziel: unter 150 MB RAM im Betrieb.
- Lernen funktioniert vollständig offline.

## Daten
- Alle Daten als sichtbare JSON-Dateien im Ordner `LernApp/`, ausserhalb des Projekts.
  Standard: `C:\Users\<Name>\LernApp` (nicht in OneDrive!), in der App änderbar (Pfad gilt pro Gerät):
  - `inhalte/<Thema>/<Unterthema>/<Kapitel>.json`
  - `bilder/`
  - `audio/<Thema>/` (MP3- oder WAV-Dateien)
  - `fortschritt/<Gerätename>.json` (jedes Gerät schreibt nur seine eigene Datei).
    Die App fragt beim ersten Start nach dem Gerätenamen, Vorschlag: Computername-Betriebssystem
    (z. B. `LnvAmar-Windows`). In den Einstellungen änderbar, gilt pro Gerät und Betriebssystem.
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
  ],
  "audio": "audio/bash/grundbefehle.mp3"
}
```
- Jede `id` ist eindeutig und ändert sich nie.
- Rückseite (`back`) enthält nur die Antwort, keine Erklärung.
- Formeln in KaTeX zwischen `$…$`, Code in Markdown-Backticks, Bilder als Pfad in `bilder/`.
- `choice`: genau 4 Optionen, eine oder mehrere richtig.
- `audio`: optional, relativer Pfad zu einer MP3- oder WAV-Datei im Datenordner.

## Navigation (Startseite)
- Die Startseite zeigt die Themen als Kacheln. Ein Klick öffnet die Unterthemen, dann die Kapitel. Keine Ebene wird übersprungen.
- Auf JEDER Ebene gibt es „Hier lernen“ mit einer Lernmethode: **Klassisch** oder **Pomodoro-Technik**
  (je Lernkarten oder Quiz) oder **Audio**.
  Gewählt wird immer der ganze Inhalt unterhalb dieser Ebene (z. B. „Bash" = alle Bash-Kapitel).
- „Thema erstellen“ fragt zuerst nach dem Ordner: bestehendes Thema und Unterthema oder neuer Ordner.
  Beim Import fragt „Wohin?“ dasselbe, vorausgewählt ist, was in der Datei steht.
- Jedes Thema, Unterthema und Kapitel hat „Bearbeiten“ und „Löschen“ (immer mit Bestätigung), auch importierte und
  vorinstallierte. Unterthemen und Kapitel lassen sich zudem verschieben. Die `id`s bleiben dabei gleich.
- Ein Kapitel bearbeitet man im selben Editor wie bei „Thema erstellen“: Karten und Quizfragen ändern, hinzufügen und
  löschen, Audio ersetzen oder entfernen.
- Methoden ohne Inhalt (z. B. kein Audio vorhanden) werden ausgegraut, nicht versteckt.

## Verhalten der App
- Audio: Abspielen von MP3 und WAV mit Play/Pause, Vor-/Zurückspulen und Fortschrittsbalken. Keine neue Bibliothek
  (HTML-`<audio>` reicht). Dazu ein Link zu Google AI Studio (TTS), um neue Audios zu erstellen.
- Audio herunterladen: Jedes Audio hat einen Knopf „Herunterladen", der die Audiodatei speichert
  (Desktop: Speicherort wählen; iPhone: über „Teilen" in Dateien sichern, z. B. für VLC).
- iPhone (PWA): Audio stoppt dort beim Sperren. Darum bietet die App auf iOS zusätzlich „In Safari öffnen" an,
  dort läuft es im Hintergrund weiter.
- Karten: Bewertung „gewusst" / „nicht gewusst", Wiederholung mit FSRS, beide Richtungen abfragbar.
- Quiz: Tippantwort exakt 1:1 (Gross-/Kleinschreibung zählt), nur Leerzeichen am Anfang/Ende ignorieren.
- Auswertung erst am Ende, ohne Erklärungen, ohne Zeitlimit, Reihenfolge nicht gemischt.
- Quizlänge wählbar: 10, 20, alle.
- Punkte: 1 Punkt pro richtige Antwort. Statistiken: Trefferquote, Lernzeit, Serie.
- Design: **Burgunderrot**, hellroter Hintergrund mit röteren Kacheln (hell) oder fast schwarz (dunkel), Schrift **Ubuntu**. Hell/Dunkel per Umschalter oben rechts (Standard: System).
  Verbindliche Vorlage mit allen Farben und der Startseite: `design/README.md`.
- Animationen: dezent und sparsam, RAM hat Vorrang. Nur CSS (transform/opacity), keine Animations-Bibliothek.
  `prefers-reduced-motion` respektieren.
- Lernkarten sehen aus wie echte Karten (Kartenform, leichter Schatten). Umdrehen mit kurzer, minimaler
  3D-Drehung (ca. 300 ms).
- Tastenkürzel: Leertaste = umdrehen, 1 = nicht gewusst, 2 = gewusst, Enter = absenden.

## Namen
Amar nennt die Beteiligten so:
- **Redman** = Claude Code (baut die App)
- **Helios** = Google Antigravity
- **Claude** = Claude-Chat (Planung)
- **Gemini** = Gemini-Chat (Lerninhalte)

## Aufgabenteilung (ab Stufe 2, 13.12.2026)
- **Claude (Chat) ist Teamleiter:** plant, prüft und schreibt die Aufträge (z. B. `design/stufe-2.md`) und darf
  `FORTSCHRITT.md` und Aufträge aktualisieren. Schreibt keinen App-Code.
- **Helios (Antigravity) programmiert Stufe 2** nach `design/stufe-2.md`.
- **Redman (Claude Code) programmiert nur, wenn Amar es sagt.**
- **Nie arbeiten Helios und Redman gleichzeitig am Code.**
- Änderungen an Datenformat oder Architektur nur nach Absprache mit Amar.
- Lerninhalte im Format lernapp-v1 erstellen ist für alle immer erlaubt.

## Übergabe zwischen den Agenten
- `FORTSCHRITT.md` im Projekt: was fertig ist, was gerade läuft, was als Nächstes kommt.
- Wer arbeitet, aktualisiert sie nach jedem abgeschlossenen Schritt und committet.
- Wer übernimmt, liest zuerst `AGENTS.md`, `FORTSCHRITT.md` und `git log`, dann geht es weiter.

## Reihenfolge der Demo
1. Import und Speichern (fertig) · 2. Navigation mit Ordnern · 3. Lernkarten mit FSRS ·
4. Quiz · 5. Punkte und Statistiken · 6. Audio · 7. Design und Tastenkürzel · 8. Syncthing und iPhone-PWA

## Vision (Phase 2, nach Schritt 8)
1. **Lerntechniken:** z. B. Pomodoro-Timer (Lernen/Pause), weitere Techniken später.
2. **Vorinstallierte Lerninhalte:** Amar legt seine eigenen Lerndateien (JSON), Audios (MP3) und Bilder in `lerninhalte/`.
   Alles darin wird mitgeliefert und beim ersten Start in den Datenordner kopiert. Agenten legen dort nichts von sich
   aus ab. Anleitung: `lerninhalte/ANLEITUNG.md`.
3. **Logo:** Pfau in 2D, auch als App-Icon.
4. **Fortschritt:** vollständig verfolgbar. Zurücksetzen pro Thema oder komplett, immer mit Bestätigung.
5. **Farben:** Burgunderrot und Hellrot (siehe `design/README.md`).
6. **Eigene Themen:** zwei Wege: importieren (von KI erstellt) oder in der App von Hand erstellen und bearbeiten
   (Karten und Quizfragen). Von Hand Erstelltes wird ebenfalls als lernapp-v1 gespeichert.

## Arbeitsweise
- Kleine, nachvollziehbare Commits mit klarer Beschreibung.
- Vor dem Commit: App starten und prüfen, dass Import, Karten und Quiz funktionieren.
- Noch nicht geplant: Tipptraining, Push-Erinnerungen, Tags.
