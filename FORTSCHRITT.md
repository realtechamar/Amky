# Fortschritt

Stand: 12.12.2026. Regeln und Reihenfolge stehen in [AGENTS.md](AGENTS.md).

## Fertig

### Schritt 1: Import und Speichern
- Grundgerüst mit Tauri 2, TypeScript und Vite.
- `src/format.ts`: prüft `lernapp-v1` und meldet alle Fehler mit Fundstelle.
- `src-tauri/src/storage.rs`: speichert Kapitel im Datenordner. Der Pfad ist in der App änderbar
  und steht pro Gerät in `datenordner.txt` im Einstellungsordner der App.
- `src/conflict.ts`: Kapitel schon vorhanden? Gleich: behalten. Alle alten `id`s vorhanden: ersetzen.
  Alte `id`s fehlen oder gespeicherte Datei beschädigt: nachfragen.

### Schritt 2: Navigation mit Ordnern
- `src/library.ts`: lädt alle Kapitel, gruppiert sie nach Thema → Unterthema → Kapitel und findet
  `id`s, die in mehreren Kapiteln vorkommen.
- `src/home.ts`: Startseite mit Ordnern, Pfad zum Zurückgehen und drei Lernmethoden pro Zeile.
- `src/import.ts`: der Import, vorher in `main.ts`. `src/main.ts` wechselt nur noch die Ansichten.

### Schritt 3: Lernkarten mit FSRS
- `src/cards.ts`: Wiederholungsplan mit ts-fsrs, fällige Karten, Ablauf einer Runde.
- `src/progress.ts`: Fortschrittsdateien prüfen und zusammenführen.
  Jedes Gerät schreibt nur `fortschritt/<Gerätename>.json`, gespeichert wird nach jeder Bewertung.
- `src/cards-view.ts`: Auswahl der Richtung, Runde, Ergebnis.
- `src/text.ts` und `src/render.ts`: Code, Formeln (KaTeX) und Bilder in Kartentexten.

### Schritt 4: Quiz
- `src/quiz.ts`: Bewertung (Tippantwort 1:1, Auswahl nur mit genau den richtigen Optionen) und Punkte.
- `src/quiz-view.ts`: Länge wählen (10, 20, alle), Fragen der Reihe nach, Auswertung am Ende.

### Schritt 5: Punkte und Statistiken
- `src/progress-store.ts`: liest und ändert den Fortschritt für alle Lernmethoden, Änderungen nacheinander.
- `src/stats.ts`: Punkte, Trefferquote, Lernzeit und Serie aus den gespeicherten Tagen.
- `src/stats-view.ts`: Tabelle für heute, 7 Tage und gesamt, erreichbar über „Statistik“ auf der Startseite.

### Schritt 6: Audio
- `src/audio-view.ts`: Play/Pause, 10 Sekunden vor und zurück, Fortschrittsbalken, Kapitel der Reihe nach.
- „Herunterladen“ fragt mit dem Tauri-Plugin dialog nach dem Speicherort.
- Link zu Google AI Studio (TTS), öffnet sich im Standardbrowser.
- `audio` wird beim Import geprüft: Pfad in `audio/`, Endung `.mp3`.

### Schritt 7: Design und Tastenkürzel
- `src/styles.css`: hell und dunkel nach System, Akzentfarbe Grün, auch für schmale Fenster.
- `src/shortcuts.ts`: Leertaste = umdrehen (bei Audio Play/Pause), 1 = nicht gewusst, 2 = gewusst.
  Enter = absenden macht das Formular selbst. Die Kürzel stehen auf den Knöpfen.
- Lernkarten sehen aus wie echte Karten und drehen sich in 300 ms um (nur CSS). Bei
  `prefers-reduced-motion` wechselt die Seite ohne Bewegung.

## Läuft gerade

### Schritt 8: Syncthing und iPhone-PWA
- Gerätename fertig: `src/device.ts` fragt beim ersten Start danach, änderbar unten auf der Startseite.
  Er steht pro Gerät in `geraetename.txt` im Einstellungsordner der App.

## Als Nächstes

### Schritt 8: Syncthing und iPhone-PWA (zusammen mit Amar)
- Syncthing auf den Geräten einrichten und mit zwei Geräten testen.
- „In Safari öffnen“ und Herunterladen über „Teilen“ auf dem iPhone.

## Zu prüfen

Entscheidungen, die Redman ohne Rückfrage getroffen hat:

- **Doppelte `id`s:** Ein Import wird abgelehnt, wenn eine `id` schon in einem anderen Kapitel vorkommt.
  Von Hand abgelegte Dateien mit doppelter `id` werden nicht geladen, sondern auf der Startseite gemeldet.
  Folge: Wer ein Kapitel umbenennt, muss zuerst die alte Datei im Datenordner löschen.
- **Ordnernamen** kommen aus der JSON-Datei, nicht aus den Ordnern auf der Festplatte.
- **Sortierung** alphabetisch, Zahlen natürlich (Kapitel 2 vor Kapitel 10).
- **Fortschrittsdatei:** Eigenes Format `amky-fortschritt-v1` mit dem FSRS-Zustand pro Karte und Richtung.
  Haben zwei Geräte dieselbe Karte bewertet, gilt die letzte Bewertung.
- **Gerätename schon vergeben:** Gibt es für einen Namen schon eine Fortschrittsdatei, fragt die App, ob sie
  zu diesem Gerät gehört. Erkannt wird das nur, wenn die Datei schon synchronisiert ist.
- **Gerät umbenennen:** Die alte Fortschrittsdatei bleibt liegen und zählt weiter mit. Das gilt auch für
  Dateien von früher, die nur nach dem Computer heissen (z. B. `LNVAMAR.json`).
- **Beschädigte eigene Fortschrittsdatei:** Lernkarten starten dann nicht, damit nichts überschrieben wird.
- **Richtungen** haben getrennte Wiederholungspläne. Vor jeder Runde wählt man, welche Seite zuerst kommt.
- **FSRS-6 in ganzen Tagen**, ohne Lernschritte im Minutenbereich. ts-fsrs 6 bietet auch FSRS-7, das aber
  in Minuten und Stunden plant. Fällig ist eine Karte ab Mitternacht des geplanten Tages.
- **Nicht gewusste Karten** kommen am Ende der Runde erneut, bis sie gewusst sind.
  Für FSRS zählt nur die erste Bewertung pro Runde.
- **„Alle lernen“** gibt es zusätzlich zu „Fällige lernen“. Auch diese Bewertungen zählen für FSRS.
- **Neue Karten** sind nicht begrenzt: Alle neuen Karten gelten sofort als fällig.
- **Bilder** gehen als `![Text](bilder/x.png)` oder als blosser Pfad `bilder/x.png` ohne Leerzeichen.
- **Quizlänge 10 oder 20** nimmt immer die ersten Fragen, weil die Reihenfolge nicht gemischt wird.
  Spätere Fragen kommen also nur mit „Alle“ dran. Alternative: beim nächsten Quiz dort weitermachen.
  Längen, für die es zu wenig Fragen gibt, sind ausgegraut.
- **Leere Antworten** werden nicht angenommen, damit ein doppeltes Enter keine Frage überspringt.
  Dafür gibt es „Weiss ich nicht“ (zählt als falsch).
- **Auswahlfragen** zeigen immer Kästchen und den Hinweis, dass mehrere Antworten richtig sein können.
  Teilweise richtig zählt als falsch.
- **Statistik pro Tag:** Gespeichert werden Summen pro Tag, Lernmethode und Gerät (`days` in der
  Fortschrittsdatei), keine einzelnen Runden. Eine Auswertung pro Thema ist damit nicht möglich.
- **Punkte** gibt es nur im Quiz, jedes Mal neu, auch beim Wiederholen. Karten haben eine eigene Trefferquote
  (nur die erste Bewertung pro Runde).
- **Lernzeit:** Pro Karte oder Frage zählen höchstens 2 Minuten, damit Pausen nicht mitzählen.
- **Abgebrochenes Quiz** zählt nicht, weder Punkte noch Lernzeit. Bei Karten zählt jede Bewertung sofort.
- **Serie:** Tage in Folge mit mindestens einer Bewertung oder einem fertigen Quiz, über alle Geräte.
  Sie reisst erst, wenn ein ganzer Tag ohne Lernen vorbei ist.
- **Ungültiger Audio-Pfad:** Die ganze Lerndatei wird abgelehnt, wie bei anderen Fehlern.
- **Audio startet nicht von selbst.** Danach läuft automatisch das nächste Kapitel mit Audio.
- **Audio im Speicher:** Die laufende MP3-Datei liegt ganz im RAM, immer nur eine. Das geht auf allen Systemen
  gleich, braucht aber während der Wiedergabe so viel RAM, wie die Datei gross ist.
- **Anhören zählt als Lernzeit** und für die Serie.
- **Rückseite der Karte** zeigt die Frage klein über der Antwort, damit man sich bewerten kann.
- **Richtig und „gewusst“** haben dasselbe Grün wie die Hauptfarbe.
- **Leertaste bei Audio** (Play/Pause) steht nicht in AGENTS.md und ist dazugekommen.
- **Leertaste auf einem Knopf** löst diesen Knopf aus, wie in jedem Programm.

## Offene Punkte

- MP3-Dateien muss man von Hand in den Ordner `audio/` legen, die App importiert nur JSON.
  Fehlt die Datei, meldet das erst die Audio-Ansicht.
- Google AI Studio liefert vermutlich WAV statt MP3 (nicht geprüft). Dann braucht es einen Zwischenschritt.
- Audio und der Speichern-Dialog sind nur unter Windows getestet, nicht unter Ubuntu und Kali.
- Beim stillen Ersetzen gehen Korrekturen verloren, die von Hand in der gespeicherten Datei gemacht wurden.
- RAM im Release-Build (privater Arbeitsspeicher, je eine Messung): 127 MB nach dem Start, aber 208 MB
  nach einem schnellen automatischen Durchlauf mit Karten, Quiz und Audio und offenem Debug-Port.
  Das Ziel von 150 MB wird nach dem Start erreicht, bei viel Nutzung nicht. Im Alltag nochmals messen.
- Speichern geht bisher nur in der Desktop-App, nicht im Browser (PWA: Schritt 8).

## Prüfen

```sh
npm test                        # Logik ohne Oberfläche
cd src-tauri && cargo test      # Speichern und Dateinamen
npm run tauri dev               # App starten
```
