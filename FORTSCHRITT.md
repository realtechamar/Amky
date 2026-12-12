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

## Läuft gerade

Nichts.

## Als Nächstes

### Schritt 2: Navigation mit Ordnern
- Gespeicherte Kapitel einlesen (es gibt noch keinen Command, der sie auflistet).
- Startseite mit Thema → Unterthema → Kapitel, Lernmethode auf jeder Ebene wählbar.
- Methoden ohne Inhalt ausgrauen.

## Offene Punkte

- Das Feld `audio` wird noch nicht geprüft, sondern nur mitgespeichert (Schritt 6).
- `id`s werden nur innerhalb einer Datei auf Doppelte geprüft, nicht über alle Kapitel.
  Wichtig, sobald Fortschritt gespeichert wird (Schritt 3).
- Beim stillen Ersetzen gehen Korrekturen verloren, die von Hand in der gespeicherten Datei gemacht wurden.
- Der RAM-Verbrauch ist noch nicht gemessen (Ziel: unter 150 MB).
- Speichern geht bisher nur in der Desktop-App, nicht im Browser (PWA: Schritt 8).

## Prüfen

```sh
npm test                        # Format und Konfliktlogik
cd src-tauri && cargo test      # Speichern und Dateinamen
npm run tauri dev               # App starten
```
