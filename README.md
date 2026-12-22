# Amky

Kostenlose Offline-Lern-App für Lernkarten (FSRS-6 & Active Recall), Quiz, Prüfungsmodus, Tippen, Audio, Pomodoro-Timer und eigene Lernunterlagen – auf Deutsch und Englisch, ohne Konto, ohne Werbung und ohne Cloud.

<!-- Platzhalter für Screenshot: ![Amky Oberfläche](docs/screenshot.png) -->

## Download

**[Amky herunterladen (Download-Seite)](https://realtechamar.github.io/Amky/)** · [Alle Releases auf GitHub](https://github.com/realtechamar/Amky/releases/latest)

- **Windows:** `Amky-Windows-Setup.exe` ausführen (kein Admin nötig). Bei SmartScreen-Warnung: **Weitere Informationen → Trotzdem ausführen**.
- **Android:** `Amky-Android.apk` installieren (**Installation aus dieser Quelle erlauben**).
- **Linux (Ubuntu / Debian):** `sudo apt install ./Amky-Linux-Debian-Ubuntu.deb`
- **Linux (Arch / CachyOS):** `sudo pacman -U ./Amky-Linux-Arch.pkg.tar.zst`
- **Linux (alle Systeme):** `chmod +x Amky-Linux.AppImage && ./Amky-Linux.AppImage`
- **iPhone / iPad:** Direkt in Safari öffnen unter **[realtechamar.github.io/Amky/app/](https://realtechamar.github.io/Amky/app/)** → **Teilen** → **«Zum Home-Bildschirm»** (Amky danach immer über das Symbol auf dem Home-Bildschirm öffnen, weil der Speicher im Safari-Tab getrennt ist).

## Kurzüberblick

- **Alle Daten bleiben lokal:** Keine Anmeldung, kein Tracking, keine Server. Auf Windows, Linux und Android liegen deine Daten als offene JSON-Dateien im Ordner `LernApp/` (ideal für [Syncthing](https://syncthing.net/)).
- **Lernmodi:** Lernkarten (FSRS-6 & Active Recall), Quiz, Prüfung, Mix, Audio/Vorlesen, Memory, Lückentext, Tippen, Ranked und Pomodoro-Timer.
- **Direkt loslegen:** Drei vorinstallierte Themen (**CODESYS-Grundlagen**, **Algebra-Regeln**, **Digitaltechnik**) sind beim ersten Start verfügbar und jederzeit löschbar. Eigene Themen erstellst du im Editor, per `.json`/`.zip`-Import oder mit einer KI deiner Wahl.
- **Sicherheit & Export:** Tägliche automatische Backups, Amky-ZIP- und Anki-CSV-Export sowie ein rein lokales Fehlerprotokoll.

## Entwicklung

Voraussetzungen: Node.js ab 24, Rust und die [Systempakete für Tauri 2](https://tauri.app/start/prerequisites/).

```sh
npm install                    # Abhängigkeiten installieren
npm run tauri dev              # Desktop-App im Entwicklungsmodus starten
npm test                       # Frontend- und Logik-Tests
cd src-tauri && cargo test     # Rust-Tests
npm run build                  # Web-Build nach dist/
npm run build:docs-app         # GitHub-Pages-PWA nach docs/app/ bauen (inkl. Meta-CSP)
```

## Lizenz

Copyright (C) 2026 realtechamar. Dieses Programm ist freie Software unter der GNU GPL v3.

Details siehe [LICENSE](LICENSE) (`GPL-3.0-only`) und [NOTICE](NOTICE). Die lokal eingebundenen Ubuntu-Schriftarten (`src/schrift/`) stehen unter der Ubuntu Font Licence 1.0.
