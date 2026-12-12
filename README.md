# Amky

Offline-Lern-App mit Lernkarten und Quiz aus JSON-Dateien. Regeln und Datenformat: [AGENTS.md](AGENTS.md).

**Stand:** Grundgerüst. Die App prüft Lerndateien im Format `lernapp-v1` und speichert sie im Datenordner (Standard: `LernApp` im Benutzerordner). Lernkarten und Quiz folgen.

## Voraussetzungen

Node.js ab 24, Rust und die [Systempakete für Tauri 2](https://tauri.app/start/prerequisites/).

## Befehle

```sh
npm install          # Abhängigkeiten installieren
npm run tauri dev    # Desktop-App starten
npm test             # Tests mit der Datei aus testdaten/
npm run tauri build  # Installationspaket bauen
```
