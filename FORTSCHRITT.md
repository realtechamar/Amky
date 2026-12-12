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

## Läuft gerade

Schritt 3: Lernkarten mit FSRS.

## Als Nächstes

Schritt 4: Quiz.

## Zu prüfen

Entscheidungen, die Redman ohne Rückfrage getroffen hat:

- **Doppelte `id`s:** Ein Import wird abgelehnt, wenn eine `id` schon in einem anderen Kapitel vorkommt.
  Von Hand abgelegte Dateien mit doppelter `id` werden nicht geladen, sondern auf der Startseite gemeldet.
  Folge: Wer ein Kapitel umbenennt, muss zuerst die alte Datei im Datenordner löschen.
- **Ordnernamen** kommen aus der JSON-Datei, nicht aus den Ordnern auf der Festplatte.
- **Sortierung** alphabetisch, Zahlen natürlich (Kapitel 2 vor Kapitel 10).
- **Audio** bleibt bis Schritt 6 ausgegraut, auch wenn ein Kapitel Audio hat.

## Offene Punkte

- Das Feld `audio` wird noch nicht geprüft, sondern nur mitgespeichert (Schritt 6).
- Beim stillen Ersetzen gehen Korrekturen verloren, die von Hand in der gespeicherten Datei gemacht wurden.
- Der RAM-Verbrauch ist noch nicht gemessen (Ziel: unter 150 MB).
- Speichern geht bisher nur in der Desktop-App, nicht im Browser (PWA: Schritt 8).

## Prüfen

```sh
npm test                        # Logik ohne Oberfläche
cd src-tauri && cargo test      # Speichern und Dateinamen
npm run tauri dev               # App starten
```
