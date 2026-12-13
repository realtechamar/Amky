# Amky

Offline-Lern-App für Karteikarten (FSRS), Quiz, Audio, kurze Denkspiele und persönliche Lernunterlagen – ohne Konto, ohne Werbung, ohne Cloud.

## Datenschutz: Alles bleibt lokal

- **Kein Konto, kein Login, kein Tracking:** Amky sendet keine Daten an einen Server.
- **Sichtbare Dateien:** Auf Windows, Linux und Android liegen deine Themen, Unterlagen und Lernstände als offene JSON-Dateien im Ordner `LernApp/` (in den Einstellungen frei wählbar).
- **Synchronisation ohne Konflikte:** Jedes Gerät schreibt ausschliesslich seine eigene Fortschrittsdatei (`fortschritt/<Gerätename>.json`) – ideal für [Syncthing](https://syncthing.net/).
- **Automatische Backups:** Einmal täglich legt Amky eine ZIP-Sicherung von `inhalte/` und `fortschritt/` ausserhalb von `LernApp/` an (die letzten 14 bleiben erhalten). Vor jedem Wiederherstellen wird automatisch zuerst ein Sicherheits-Backup erstellt.

## Installation

Aktuelle Pakete findest du unter **Releases**:

- **Windows:** `Amky_*_Windows-Setup.exe` herunterladen und ausführen (installiert nur für den eigenen Benutzer, ohne Admin-Rechte).
  > **Hinweis zu Windows SmartScreen:** Weil der Installer privat erstellt und nicht kostenpflichtig zertifiziert ist, zeigt Windows beim ersten Öffnen ggf. eine Warnung («Der Computer wurde durch Windows geschützt»). Klicke auf **Weitere Informationen → Trotzdem ausführen**.
- **Linux (Ubuntu & Xubuntu):** `sudo apt install ./Amky_*_amd64.deb`
- **Android:** `Amky_*_Android.apk` aufs Handy kopieren, antippen und die Installation aus dieser Quelle erlauben.
- **iPhone / iPad (PWA):** Webadresse in Safari öffnen → **Teilen → Zum Home-Bildschirm** → Amky danach immer vom Home-Bildschirm starten. Wichtig: Auf iOS liegen die Daten lokal im Browser – bitte regelmässig über **Einstellungen → Export** sichern.

## Erste Schritte

1. **Gerätenamen bestätigen:** Beim ersten Start schlägt Amky einen Namen wie `MeinPC-Windows` vor.
2. **Themen erstellen oder importieren:** Unter **+ Erstellen / Import** kannst du eigene Kapitel im Editor schreiben, bestehende `.json`-/`lernapp-v1`- oder `.zip`-Dateien importieren oder über **Mit KI lernen** den fertigen Prompt kopieren und Lerninhalte mit einer KI deiner Wahl erstellen lassen.
3. **Lernen:** Öffne ein Thema → Unterthema → Kapitel und wähle **Karteikarten**, **Quiz**, **Mix**, **Audio**, **Memory**, **Lückentext**, **Ranked** oder **Pomodoro**.
4. **Bibliothek & Fortschritt:** Unter **Bibliothek** ordnest du PDFs, Fotos, Audios, Links und Notizen in Ordnern; unter **Fortschritt** siehst du Beherrschung, 12-Wochen-Kalender, Tagesziel, Aufholmodus und Prüfungsplan.

---

## Entwicklung & Bauen

Regeln und Datenformat: [AGENTS.md](AGENTS.md). Aktueller Stand: [FORTSCHRITT.md](FORTSCHRITT.md). Eigene vorinstallierte Inhalte: [lerninhalte/ANLEITUNG.md](lerninhalte/ANLEITUNG.md).

**Voraussetzungen:** Node.js ab 24, Rust und die [Systempakete für Tauri 2](https://tauri.app/start/prerequisites/).

```sh
npm install                              # Abhängigkeiten installieren
npm run tauri dev                        # Desktop-App im Entwicklungsmodus starten
npm test                                 # Node-Tests (Logik, Import, Export, Backups, 2000-Karten-Stresstest)
cd src-tauri && cargo test               # Rust-Tests (Speichern, Sicherheit, Backups)
npm run build                            # Web-Version (PWA) nach dist/ bauen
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
