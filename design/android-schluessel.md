# Android-Schlüssel einrichten (einmalig)

Dieses Skript erstellt deinen eigenen Android-Signaturschlüssel **ausserhalb des Projekts** (`%USERPROFILE%\Amky-Schluessel\amky.jks`), lädt ihn verschlüsselt als GitHub-Secret hoch und startet direkt den Release-Bau.

## So startest du das Skript
1. PowerShell im Projektordner `C:\Users\amarm\Projekte\lernapp` öffnen.
2. Ausführen:
   ```powershell
   .\scripts\android-schluessel.ps1
   ```
3. Falls Java (`keytool`) noch fehlt, installiert das Skript es automatisch per `winget`.
4. Ein starkes Passwort zweimal verdeckt eingeben (wird nie angezeigt und nie im Projekt gespeichert).

## Wichtig
- **Datei `%USERPROFILE%\Amky-Schluessel\amky.jks` (USB-Stick) und Passwort (Passwortmanager) sofort sichern** – ohne sie gibt es keine Updates mehr für installierte Android-Handys. Datei **nie** ins Repo kopieren.
