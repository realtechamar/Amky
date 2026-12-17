# Auftrag an Helios: Launch v1.1.0 (16.12.2026)

Von Claude (Teamleiter), freigegeben für den sofortigen Launch.
**Arbeite ohne Rückfragen und ohne Pausen.** Entscheide selbst. Wenn etwas unklar ist, nimm die sicherere Variante und schreibe sie in `FORTSCHRITT.md`.

## Erlaubt (ohne zu fragen)
- Alles im Projektordner ändern, testen, committen, pushen.
- Fehler in Code, Tests, CI und Doku selbst beheben (zuerst ein Test, dann die Korrektur).
- Version auf `1.1.0` setzen, Workflow anpassen, Skripte und Anleitungen schreiben.

## Verboten (auch jetzt)
- Echte Daten in `<Benutzerordner>\LernApp` anfassen. Löschen nur mit festen, vollständigen Pfaden im Projektordner.
- Passwörter, Schlüssel oder Keystores **erzeugen, lesen, speichern oder ausgeben**. Der Android-Schlüssel wird lokal selbst erstellt (Schritt 3).
- Das Repo öffentlich machen. Das Release **veröffentlichen** (nur als Entwurf/Draft bauen, Veröffentlichen erfolgt manuell per «Publish»).
- Neue Abhängigkeiten, Änderungen am Format von `material/` oder `fortschritt/`.

## Schritte (in dieser Reihenfolge, alles erledigen)

### 1. Alles prüfen
`npm test`, `tsc`, `cargo test`, `npm audit --omit=dev`, `cargo audit`, CI auf `main` grün. Rote Punkte selbst beheben. Ergebnis mit echten Zahlen in `FORTSCHRITT.md`.

### 2. Letzter Sicherheitscheck vor dem Launch
- Git-Verlauf **und** aktueller Stand nach Geheimnissen durchsuchen: `.jks`, `.keystore`, `.env`, `password`, `storePassword`, `token`, `api_key`, `BEGIN PRIVATE KEY`. Fund: melden, nicht selbst Verlauf umschreiben.
- Persönliche Daten im Repo suchen (Adresse, Telefon, E-Mail, private Lerninhalte in `lerninhalte/`). Fund: auflisten in `FORTSCHRITT.md` unter «Nächste Schritte», nichts löschen.
- CSP, `open_url` (nur http/https), Import-Limits, Fehlerprotokoll nochmals kurz gegenprüfen.

### 3. Android-Schlüssel: Skript (Passwort bleibt privat)
Schreibe `scripts/android-schluessel.ps1` (PowerShell, Windows) plus kurze Anleitung `design/android-schluessel.md` (höchstens 15 Zeilen, einfaches Deutsch):
- Fragt das Passwort mit `Read-Host -AsSecureString` ab (zweimal), gibt es **nie** aus und schreibt es in keine Datei im Projekt.
- Erzeugt mit `keytool` einen Keystore ausserhalb des Repos: `%USERPROFILE%\Amky-Schluessel\amky.jks` (Gültigkeit 10000 Tage, Alias `amky`).
- Setzt mit `gh secret set` die Secrets `ANDROID_KEYSTORE` (Base64) und `ANDROID_KEYSTORE_PASSWORD` für `realtechamar/Amky`.
- Prüft vorher `gh auth status`; falls nicht angemeldet, sagt es klar, was zu tun ist (`gh auth login`, im Browser).
- Weist deutlich darauf hin: Datei `amky.jks` und Passwort sichern (USB-Stick + Passwortmanager). Ohne sie gibt es nie wieder Updates für installierte Handys.
- Startet am Ende den Release-Bau (`gh workflow run`, siehe Schritt 4).

### 4. Release-Workflow
- Der Workflow soll per `workflow_dispatch` (und beim Tag `v1.1.0`) alle vier Dateien bauen: `Amky_1.1.0_Windows-Setup.exe`, `Amky_1.1.0_Android.apk`, `Amky_1.1.0_amd64.deb`, `Amky_1.1.0_iPhone-PWA.zip`.
- Version `1.1.0` in `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, Lock-Dateien. Die App zeigt «1.1.0».
- Android: **nur** mit den Secrets signieren. Fehlen sie, bricht der Bau mit klarer Meldung ab (kein Rückfall auf den Testschlüssel). Danach `apksigner verify` und prüfen, dass es nicht der Debug-Schlüssel ist.
- Release als **Draft** `v1.1.0` mit kurzen Release-Notes (Deutsch, max. 15 Zeilen: Neues, Bekanntes, Installation).
- Teste den Workflow so weit wie möglich ohne Secrets (Trockenlauf/Syntax), damit am Ende nur noch das Skript gestartet werden muss.

### 5. iPhone-PWA
`npm run build:pwa` (mit `_headers`/CSP), Offline-Test, `design/pwa-veroeffentlichen.md` auf Stand bringen (Cloudflare Pages, Direct Upload, Safari → Zum Home-Bildschirm).

### 6. Launch-Doku
In `FORTSCHRITT.md` den Abschnitt «Läuft gerade» und «Nächste Schritte» ersetzen durch eine **Launch-Anleitung mit höchstens 6 Schritten**:
1. Skript `scripts/android-schluessel.ps1` starten (Passwort selbst wählen und sichern).
2. Warten bis der Bau fertig ist (Link zur Actions-Seite).
3. Entwurf `v1.1.0` öffnen, Dateien prüfen, `.deb`/Setup.exe kurz testen.
4. «Publish release» klicken (Haken «Set as the latest release»).
5. `v1.1.0-rc` danach wieder als Pre-release markieren.
6. Cloudflare-Upload für das iPhone (nur wenn gewünscht).
Dazu eine **Kurz-Checkliste (10 Minuten)** für den Praxistest: starten, Kapitel importieren, Karteikarten, Quiz, Tippen, Audio, Export/Import.

### 7. Abschluss
Alles committen und pushen. Oben in `FORTSCHRITT.md` ein Absatz «Stand»: was fertig ist und was noch manuell zu tun ist (Skript, Test, Publish). Keine Rückfrage, ausser das Skript ist nicht ausführbar.
