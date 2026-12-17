# Amky

Offline-Lern-App für Karteikarten (FSRS-6 & Active Recall), Quiz, Prüfungsmodus, Tippen, Audio/Vorlesen, Pomodoro-Fokus-Timer, kurze Denkspiele und persönliche Lernunterlagen – ohne Konto, ohne Werbung, ohne Cloud.

## Datenschutz & Sicherheit: Alles bleibt lokal

- **Kein Konto, kein Login, kein Tracking:** Amky sendet keine Daten an einen Server. Auch das lokale Fehlerprotokoll bleibt auf dem Gerät und wird nur auf Wunsch per **«Fehler melden»** in die Zwischenablage kopiert.
- **Sichtbare Dateien:** Auf Windows, Linux und Android liegen deine Themen, Unterlagen und Lernstände als offene JSON-Dateien im Ordner `LernApp/` (in den Einstellungen frei wählbar).
- **Synchronisation ohne Konflikte:** Jedes Gerät schreibt ausschliesslich seine eigene Fortschrittsdatei (`fortschritt/<Gerätename>.json`) – ideal für [Syncthing](https://syncthing.net/).
- **Automatische Backups & Import-Schutz:** Einmal täglich legt Amky eine ZIP-Sicherung von `inhalte/` und `fortschritt/` ausserhalb von `LernApp/` an (die letzten 14 bleiben erhalten). Vor jedem Wiederherstellen wird zuerst ein Sicherheits-Backup erstellt; beim Import schützen Grössenlimits und Zip-Bomben-Prüfungen vor beschädigten oder überlangen Dateien.

## Download & Installation

Die fertigen Installationspakete findest du direkt unter **[GitHub Releases (neueste Version)](https://github.com/realtechamar/Amky/releases/latest)**:

- **Windows:** `Amky_*_Windows-Setup.exe` herunterladen und ausführen (installiert nur für den eigenen Benutzer, ohne Admin-Rechte).
  > **Hinweis zu Windows SmartScreen:** Weil der Installer privat erstellt und nicht kostenpflichtig zertifiziert ist, zeigt Windows beim ersten Öffnen ggf. eine Warnung («Der Computer wurde durch Windows geschützt»). Klicke auf **Weitere Informationen → Trotzdem ausführen**.
- **Linux (Ubuntu & Xubuntu):** `sudo apt install ./Amky_*_amd64.deb`
- **Linux (Arch / CachyOS als AppImage):**
  1. Abhängigkeit `webkit2gtk-4.1` installieren (falls noch nicht vorhanden):
     ```sh
     sudo pacman -S webkit2gtk-4.1
     ```
  2. AppImage ausführbar machen und starten:
     ```sh
     chmod +x Amky_*_x86_64.AppImage
     ./Amky_*_x86_64.AppImage
     ```
     *(Falls FUSE nicht aktiv ist, alternativ mit `APPIMAGE_EXTRACT_AND_RUN=1 ./Amky_*_x86_64.AppImage` starten.)*
- **Android:** `Amky_*_Android.apk` aufs Handy laden (bei privatem Repo im Handy-Browser bei GitHub anmelden oder per Kabel/Dateiübertragung vom PC kopieren), antippen und die Installation aus dieser Quelle erlauben.
- **iPhone / iPad (PWA):** Den Inhalt von `Amky_*_iPhone-PWA.zip` (Ordner `pwa-dist/` inkl. `_headers`) über Cloudflare Pages hosten (Anleitung: [design/pwa-veroeffentlichen.md](design/pwa-veroeffentlichen.md)) und die Adresse in Safari öffnen → **Teilen → Zum Home-Bildschirm** → Amky danach immer vom Home-Bildschirm starten. Auf iOS liegen die Daten lokal im Browser – bitte regelmässig über **Einstellungen → Export** sichern.

## Erste Schritte

1. **Gerätenamen bestätigen:** Beim ersten Start schlägt Amky einen Namen wie `MeinPC-Windows` vor und richtet drei Beispielthemen ein (**CODESYS-Guide**, **Algebra-Regeln**, **Linux-Bash-Guide**), die du direkt ausprobieren oder über `⋯ → Löschen` entfernen kannst.
2. **Themen erstellen oder importieren:**
   - **Mit KI erstellen (ohne API-Schlüssel):** Thema oder Lernstoff eingeben → ChatGPT, Claude, Gemini oder deinen eigenen KI-Link (Custom GPT / Gemini-Gem unter Einstellungen) öffnen → KI-Antwort einfügen → automatische JSON-Erkennung & Direkt-Import. Zusätzlich steht ein **sokratischer KI-Tutor-Prompt** für geführte Leitfragen bereit.
   - **Von Hand / Datei-Import:** Unter **+ Erstellen / Import** eigene Kapitel im Editor schreiben oder `.json`-/`lernapp-v1`-Dateien, `.zip`-Exporte, Audios (MP3/WAV) und Bilder importieren.
3. **Lernen:** Öffne ein Thema → Unterthema → Kapitel und wähle aus allen 10 Modi: **Karteikarten** (FSRS-6 & optionales Active-Recall-Tippen), **Quiz**, **Prüfung** (Klausur-Simulation mit Zeitlimit), **Mix**, **Audio** (inkl. Direkt-Upload, **«Vorlesen lassen»** und **«Studio-Audio erstellen»**), **Memory**, **Lückentext**, **Tippen** (wie keybr mit Live-WPM & Genauigkeit), **Ranked** oder **Pomodoro** (globaler Fokus-Timer `◷` in der oberen Leiste).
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

### Linux und Android über GitHub Actions

Beides baut und testet GitHub, gestartet wird von Hand:

```sh
gh workflow run apps.yml                      # dauert etwa 15–20 Minuten
gh run download -n amky-linux -n amky-android # .deb und APK des letzten Laufs
```

### Android-Schlüssel

Android nimmt ein Update nur an, wenn es mit demselben Schlüssel signiert ist. Ohne eigenen Schlüssel benutzt jeder Bau einen neuen, dann hilft nur Deinstallieren, und das löscht die Daten auf dem Handy. Einmal einrichten:

```sh
keytool -genkeypair -keystore amky.jks -alias amky -keyalg RSA -keysize 2048 -validity 10000
# Linux / macOS / Git Bash:
base64 -w0 amky.jks | gh secret set ANDROID_KEYSTORE
# Windows PowerShell:
# [Convert]::ToBase64String([IO.File]::ReadAllBytes("amky.jks")) | gh secret set ANDROID_KEYSTORE
gh secret set ANDROID_KEYSTORE_PASSWORD
```

`keytool` gehört zu Java. `amky.jks` und das Passwort sicher aufbewahren und nie ins Repo legen: Geht der Schlüssel verloren, gibt es keine Updates mehr ohne Neuinstallation.

**Wechsel vom bisherigen Testschlüssel auf deinen eigenen Schlüssel (einmalig nötig):**
1. In der bisherigen Amky-App auf dem Handy unter **Einstellungen → Export** alle Themen als Amky-ZIP exportieren.
2. Alte Amky-App deinstallieren (sonst lehnt Android das neu signierte APK ab).
3. Neu signiertes APK installieren.
4. Exportiertes Amky-ZIP wieder importieren. Danach funktionieren alle künftigen Updates ohne Datenverlust.

---

## Lizenz

Amky steht unter der **[MIT-Lizenz](LICENSE)**.

Die lokal eingebundenen Ubuntu-Schriftarten unter `src/schrift/` stehen separat unter der **Ubuntu Font Licence 1.0** ([src/schrift/LICENCE.txt](src/schrift/LICENCE.txt)). Weitere verwendete Open-Source-Bibliotheken (u. a. Tauri, ts-fsrs, KaTeX, highlight.js, fflate) sind in der App unter **Info → Open-Source- & Schriftlizenzen** aufgeführt.
