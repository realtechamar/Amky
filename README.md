# Amky

Offline-Lern-App mit Lernkarten und Quiz aus JSON-Dateien. Regeln und Datenformat: [AGENTS.md](AGENTS.md).

**Stand:** Die App importiert Lerndateien im Format `lernapp-v1` in den Datenordner (Standard: `LernApp` im Benutzerordner) und fragt sie als Lernkarten oder Quiz ab, klassisch oder mit Pomodoro-Timer. Themen lassen sich auch in der App erstellen. Dazu kommen Audio und Statistiken. Drei Lektionen sind vorinstalliert. Auf dem iPhone läuft Amky als PWA. Was noch fehlt, steht in [FORTSCHRITT.md](FORTSCHRITT.md).

## Voraussetzungen

Node.js ab 24, Rust und die [Systempakete für Tauri 2](https://tauri.app/start/prerequisites/).

## Befehle

```sh
npm install          # Abhängigkeiten installieren
npm run tauri dev    # Desktop-App starten
npm run build        # Web-Version für das iPhone nach dist/ bauen
npm test             # Tests mit der Datei aus testdaten/
npm run tauri build  # Installationspaket bauen
npm run tauri build -- --bundles nsis  # nur den Windows-Installer (liegt in src-tauri/target/release/bundle/nsis/)
```
