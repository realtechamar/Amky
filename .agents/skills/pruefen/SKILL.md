---
name: pruefen
description: Amky vollständig prüfen (Tests, Typen, Rust, Oberfläche im Browser)
---

# Amky prüfen

1. Im Projektordner `npm test` ausführen. Fehler zuerst beheben.
2. `npm run build` ausführen (prüft TypeScript und baut die Web-Version).
3. Im Ordner `src-tauri` `cargo test` ausführen.
4. `npm run dev` starten und die Oberfläche mit dem Browser-Agenten unter http://localhost:1420 prüfen:
   Startseite (Hell und Dunkel), Thema öffnen, Klassisch → Lernkarten umdrehen und bewerten, Quiz durchspielen,
   Pomodoro, Audio, Importieren mit einer Datei aus `testdaten/`. Screenshots machen.
5. Dev-Server danach beenden, damit Port 1420 frei ist.
6. Kurzen Bericht schreiben: was geprüft, was gefunden, was behoben.
