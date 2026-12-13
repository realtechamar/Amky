# Amky

Offline-Lern-App mit Lernkarten und Quiz aus JSON-Dateien. Regeln und Datenformat: [AGENTS.md](AGENTS.md).

**Stand:** Die App importiert Lerndateien im Format `lernapp-v1` in den Datenordner (Standard: `LernApp` im Benutzerordner) und fragt sie als Lernkarten oder Quiz ab, klassisch oder mit Pomodoro-Timer. Themen lassen sich auch in der App erstellen. Dazu kommen Audio und Statistiken. Eigene Lerndateien in [lerninhalte/](lerninhalte/ANLEITUNG.md) werden mitgeliefert. Amky läuft unter Windows, Ubuntu, Xubuntu und Android, auf dem iPhone als PWA. Was noch fehlt, steht in [FORTSCHRITT.md](FORTSCHRITT.md).

## Voraussetzungen

Node.js ab 24, Rust und die [Systempakete für Tauri 2](https://tauri.app/start/prerequisites/).

## Befehle

```sh
npm install          # Abhängigkeiten installieren
npm run tauri dev    # Desktop-App starten
npm run build        # Web-Version für das iPhone nach dist/ bauen
npm run icons        # App-Icons aus design/ neu erzeugen
npm test             # Tests mit der Datei aus testdaten/
npm run tauri build  # Installationspaket bauen
npm run tauri build -- --bundles nsis  # nur den Windows-Installer (liegt in src-tauri/target/release/bundle/nsis/)
```

## Linux und Android

Beides baut und testet GitHub, gestartet wird von Hand:

```sh
gh workflow run apps.yml                      # dauert etwa 20 Minuten
gh run download -n amky-linux -n amky-android # .deb und APK des letzten Laufs
```

Installieren:

- **Ubuntu und Xubuntu:** `sudo apt install ./Amky_*_amd64.deb`
- **Android:** APK aufs Handy kopieren, antippen und die Installation aus dieser Quelle erlauben.

### Android-Schlüssel

Android nimmt ein Update nur an, wenn es mit demselben Schlüssel signiert ist. Ohne eigenen Schlüssel benutzt jeder
Bau einen neuen, dann hilft nur Deinstallieren, und das löscht die Daten auf dem Handy. Einmal einrichten:

```sh
keytool -genkeypair -keystore amky.jks -alias amky -keyalg RSA -keysize 2048 -validity 10000
# Linux / macOS / Git Bash:
base64 -w0 amky.jks | gh secret set ANDROID_KEYSTORE
# Windows PowerShell:
# [Convert]::ToBase64String([IO.File]::ReadAllBytes("amky.jks")) | gh secret set ANDROID_KEYSTORE
gh secret set ANDROID_KEYSTORE_PASSWORD
```

`keytool` gehört zu Java. `amky.jks` und das Passwort sicher aufbewahren und nie ins Repo legen: Geht der Schlüssel
verloren, gibt es keine Updates mehr ohne Neuinstallation.

**Wechsel vom bisherigen Testschlüssel auf deinen eigenen Schlüssel (einmalig nötig):**
1. In der bisherigen Amky-App auf dem Handy unter **Einstellungen → Export** alle Themen als Amky-ZIP exportieren.
2. Alte Amky-App deinstallieren (sonst lehnt Android das neu signierte APK ab).
3. Neu signiertes APK installieren.
4. Exportiertes Amky-ZIP wieder importieren. Danach funktionieren alle künftigen Updates ohne Datenverlust.
