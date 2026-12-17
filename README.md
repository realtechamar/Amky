# Amky

Offline-Lern-App für Lernkarten (FSRS-6 & Active Recall), Quiz, Prüfungsmodus, Tippen, Audio/Vorlesen, Pomodoro-Fokus-Timer, kurze Denkspiele und persönliche Lernunterlagen – ohne Konto, ohne Werbung, ohne Cloud.

## Datenschutz & Sicherheit: Alles bleibt lokal

- **Kein Konto, kein Login, kein Tracking:** Alle Daten bleiben lokal auf deinem Gerät – Amky sendet keine Daten an einen Server. Auch das lokale Fehlerprotokoll bleibt auf dem Gerät und wird nur auf Wunsch per **«Fehler melden»** in die Zwischenablage kopiert.
- **Sichtbare Dateien:** Auf Windows, Linux und Android liegen deine Themen, Unterlagen und Lernstände als offene JSON-Dateien im Ordner `LernApp/` (in den Einstellungen frei wählbar).
- **Synchronisation ohne Konflikte:** Jedes Gerät schreibt ausschliesslich seine eigene Fortschrittsdatei (`fortschritt/<Gerätename>.json`) – ideal für [Syncthing](https://syncthing.net/).
- **Automatische Backups & Import-Schutz:** Einmal täglich legt Amky eine ZIP-Sicherung von `inhalte/` und `fortschritt/` ausserhalb von `LernApp/` an (die letzten 14 bleiben erhalten). Vor jedem Wiederherstellen wird zuerst ein Sicherheits-Backup erstellt; beim Import schützen Grössenlimits und Zip-Bomben-Prüfungen vor beschädigten oder überlangen Dateien.

## Download & Installation

Alle 6 Installationspakete findest du direkt unter **[GitHub Releases (neueste Version)](https://github.com/realtechamar/Amky/releases/latest)**:

- **Windows:** `Amky_1.0.0_Windows-Setup.exe` herunterladen und ausführen (installiert nur für den eigenen Benutzer, ohne Admin-Rechte).
  > **Hinweis zu Windows SmartScreen:** Weil der Installer privat erstellt und nicht kostenpflichtig zertifiziert ist, zeigt Windows beim ersten Öffnen ggf. eine Warnung («Der Computer wurde durch Windows geschützt»). Klicke auf **Weitere Informationen → Trotzdem ausführen**.
- **Linux (Ubuntu & Xubuntu):**
  ```sh
  sudo apt install ./Amky_1.0.0_amd64.deb
  ```
- **Linux (Arch / CachyOS):**
  - **Empfohlen (Arch-Paket mit Startmenü-Eintrag & Icon):**
    ```sh
    sudo pacman -U ./Amky_1.0.0_x86_64.pkg.tar.zst
    ```
    *(Installiert die Abhängigkeiten `webkit2gtk-4.1` und `gtk3` automatisch mit.)*
  - **Alternative (AppImage für Arch/CachyOS und weitere Distributionen):**
    ```sh
    sudo pacman -S webkit2gtk-4.1
    chmod +x Amky_1.0.0_x86_64.AppImage
    ./Amky_1.0.0_x86_64.AppImage
    ```
    *(Falls FUSE nicht aktiv ist, alternativ mit `APPIMAGE_EXTRACT_AND_RUN=1 ./Amky_1.0.0_x86_64.AppImage` starten.)*
- **Android:** `Amky_1.0.0_Android.apk` aufs Handy herunterladen (oder per Kabel/Dateiübertragung vom PC kopieren), antippen und die Installation aus dieser Quelle erlauben.
- **iPhone / iPad (PWA):** Den Inhalt von `Amky_1.0.0_iPhone-PWA.zip` (Ordner `pwa-dist/` inkl. `_headers`) über Cloudflare Pages hosten (Anleitung: [design/pwa-veroeffentlichen.md](design/pwa-veroeffentlichen.md)) und die Adresse in Safari öffnen → **Teilen → Zum Home-Bildschirm** → Amky danach immer vom Home-Bildschirm starten. Auf iOS liegen die Daten lokal im Browser – bitte regelmässig über **Einstellungen → Export** sichern.

## Erste Schritte

1. **Gerätenamen bestätigen:** Beim ersten Start schlägt Amky einen Namen wie `MeinPC-Windows` vor und richtet drei markierte Beispielthemen ein (**CODESYS-Guide**, **Algebra-Regeln**, **Linux-Bash-Guide**), die du direkt ausprobieren oder über `⋯ → Löschen` dauerhaft entfernen kannst.
2. **Themen erstellen oder importieren:**
   - **Mit KI erstellen (ohne API-Schlüssel):** Thema oder Lernstoff eingeben → ChatGPT, Claude, Gemini oder deinen eigenen KI-Link (Custom GPT / Gemini-Gem unter Einstellungen) öffnen → KI-Antwort einfügen → automatische JSON-Erkennung & Direkt-Import. Zusätzlich steht ein **sokratischer KI-Tutor-Prompt** für geführte Leitfragen bereit.
   - **Von Hand / Datei-Import:** Unter **+ Erstellen / Import** eigene Kapitel im Editor schreiben oder `.json`-/`lernapp-v1`-Dateien, `.zip`-Exporte, Audios (MP3/WAV) und Bilder importieren.
3. **Lernen:** Öffne ein Thema → Unterthema → Kapitel und wähle aus allen 10 Modi: **Lernkarten** (FSRS-6 & optionales Active-Recall-Tippen), **Quiz**, **Prüfung** (Klausur-Simulation mit Zeitlimit), **Mix**, **Audio** (inkl. Direkt-Upload, **«Vorlesen lassen»** und **«Studio-Audio erstellen»**), **Memory**, **Lückentext**, **Tippen** (wie keybr mit Live-WPM & Genauigkeit), **Ranked** oder **Pomodoro** (globaler Fokus-Timer `◷` in der oberen Leiste).
4. **Bibliothek & Fortschritt:** Unter **Bibliothek** ordnest du PDFs, Fotos, Audios, Links und Notizen in Ordnern; unter **Fortschritt** siehst du Beherrschung, 12-Wochen-Kalender, Tagesziel, Tippen-Statistik, kognitives Warm-up, Aufholmodus und Prüfungsplan.

---

## Entwicklung & Bauen

Regeln: [AGENTS.md](AGENTS.md). Aktueller Stand: [FORTSCHRITT.md](FORTSCHRITT.md). Eigene vorinstallierte Inhalte: [lerninhalte/ANLEITUNG.md](lerninhalte/ANLEITUNG.md).

**Voraussetzungen:** Node.js ab 24, Rust und die [Systempakete für Tauri 2](https://tauri.app/start/prerequisites/).

```sh
npm install                              # Abhängigkeiten installieren
npm run tauri dev                        # Desktop-App im Entwicklungsmodus starten
npm test                                 # Node-Tests (Logik, Import, Export, Backups, Limits, 2000-Karten-Stresstest)
cd src-tauri && cargo test               # Rust-Tests (Speichern, Sicherheit, Backups)
npm run build                            # Web-Version (PWA) nach dist/ bauen
npm run build:pwa                        # Fertiges Cloudflare-Pages-Paket nach pwa-dist/ bauen (inkl. _headers)
npm run icons                            # App-Icons aus design/ neu erzeugen
npm run tauri build -- --bundles nsis    # Windows-Installer bauen (src-tauri/target/release/bundle/nsis/)
```

### Release-Bau über GitHub Actions

Der Release-Workflow (`.github/workflows/release.yml`) baut alle sechs Dateien (Windows, `.deb`, Arch `.pkg.tar.zst`, AppImage, Android-APK, iPhone-PWA) und erstellt ein Draft-Release:

```sh
gh workflow run release.yml --repo realtechamar/Amky
```

### Android-Schlüssel

Android nimmt ein Update nur an, wenn es mit demselben Schlüssel signiert ist. Ohne eigene Secrets (`ANDROID_KEYSTORE` und `ANDROID_KEYSTORE_PASSWORD`) bricht der Android-Bau bewusst ab. Einmalige Einrichtung per Skript unter Windows: [design/android-schluessel.md](design/android-schluessel.md) (`scripts/android-schluessel.ps1`).

`amky.jks` und das Passwort sicher aufbewahren (z. B. USB-Stick + Passwortmanager) und **nie** ins Repo legen: Geht der Schlüssel verloren, gibt es keine Updates mehr ohne Neuinstallation.

**Wechsel von einer früheren Test-Installation auf deinen eigenen Schlüssel (einmalig nötig):**
1. In der bisherigen Amky-App auf dem Handy unter **Einstellungen → Export** alle Themen als Amky-ZIP exportieren.
2. Alte Amky-App deinstallieren (sonst lehnt Android das neu signierte APK ab).
3. Neu signiertes APK installieren.
4. Exportiertes Amky-ZIP wieder importieren. Danach funktionieren alle künftigen Updates ohne Datenverlust.

---

## Lizenz

Copyright (C) 2026 realtechamar. Dieses Programm ist freie Software unter der GNU GPL v3.

Amky steht unter der **[GNU General Public License v3.0 (GPL-3.0-only)](LICENSE)** (siehe auch [NOTICE](NOTICE)).

Die lokal eingebundenen Ubuntu-Schriftarten unter `src/schrift/` stehen separat unter der **Ubuntu Font Licence 1.0** ([src/schrift/LICENCE.txt](src/schrift/LICENCE.txt)). Weitere verwendete Open-Source-Bibliotheken (u. a. Tauri, ts-fsrs, KaTeX, highlight.js, fflate) sind in der App unter **Info → Open-Source- & Schriftlizenzen** aufgeführt.
