# Stufe 2: Amky reisetauglich und lernwirksam machen (Helios)

Frist: 2 Tage (vor Abreise). **Helios programmiert, Redman nur bei Bedarf und nie gleichzeitig.**
Teamleitung und Prüfung: Claude. Vorher lesen: AGENTS.md, FORTSCHRITT.md, design/README.md.

## Unverletzliche Regeln
- Echte Daten in `<Benutzerordner>\LernApp` **nie löschen, nie verschieben, nie zum Testen benutzen.**
  Tests nur mit `testdaten/` oder einem frischen Temp-Ordner.
- Löschen nur mit festen, vollständigen Pfaden im Projektordner (Ausnahme: Backup-Rotation, siehe A1).
- Keine Passwörter, Keystores oder Schlüssel in Repo, Chat oder Logs. Secrets werden nur lokal eingetragen.
- Bestehende lernapp-v1-Dateien und Fortschrittsdateien müssen unverändert weiter funktionieren.
- Neue Abhängigkeiten nur nach Rückfrage (Ausnahme: ein kleines ZIP-Modul, falls nötig, z. B. `fflate`).

## Skills (wenige, gezielt)
- **Schon vorhanden** in `.agents/skills/`: `frontend-design`, `pruefen`, `uebergabe`. Nicht neu installieren.
- **Neu installieren**, nur diese zwei aus `obra/superpowers` nach `.agents/skills/`:
  `systematic-debugging` und `test-driven-development`. Nicht das ganze Paket.
- Nichts mit Firebase, Datenbanken, Login, Cloud oder Zahlungen: Amky läuft offline.
- Einsatz: `/test-driven-development` bei A1, A2, B1 · `/systematic-debugging` bei hartnäckigen Fehlern ·
  `/frontend-design` nur bei C · `/pruefen` nach jedem Punkt · `/uebergabe` am Ende.

## Meilenstein Tag 1: Release v0.2.0 nur mit A
A ist das Wichtigste. **Ende Tag 1 wird v0.2.0 gebaut und veröffentlicht**, auch wenn B noch fehlt.
So steht sicher eine reisetaugliche Version bereit.

### A1 Automatische Backups
- Beim Start und danach höchstens 1× pro Tag: datierte Kopie von `inhalte/` und `fortschritt/` (ohne Audio, ohne Material).
- Ziel: **ausserhalb** von LernApp, im App-Datenordner (`<AppData>/backups/amky-JJJJ-MM-TT-HHMM.zip`),
  damit Syncthing die Backups nicht mitkopiert.
- Die letzten 14 behalten. Gelöscht werden nur Dateien, die genau dem Muster `amky-*.zip` im Backup-Ordner entsprechen.
- Einstellungen: «Backup jetzt», Liste der Backups, «Wiederherstellen». Vor jedem Wiederherstellen wird automatisch
  zuerst ein Backup des aktuellen Stands gemacht.
- Tests: Backup erstellen, Rotation (15 → 14), Wiederherstellen in Temp-Ordner.

### A2 Export
- Pro Kapitel, Thema oder alles: lernapp-v1-ZIP (Kapitel-JSONs, auf Wunsch mit Audio) und Anki-CSV
  (Vorderseite;Rückseite, UTF-8, Semikolon, Felder korrekt in Anführungszeichen).
- Der ZIP-Export muss sich in Amky wieder importieren lassen (Test: Export → Import → gleiche Karten).
- iPhone: Export über «Teilen» in die Dateien-App.

### A3 Android mit eigenem Schlüssel
- Signieren über GitHub-Secrets (Keystore und Secrets werden lokal selbst angelegt, Anleitung in README).
- **Wichtig:** Der Wechsel vom bisherigen Schlüssel erzwingt einmal Deinstallieren = Datenverlust auf dem Handy.
  Darum unter «Nächste Schritte» klar schreiben: zuerst exportieren, dann deinstallieren, neue APK installieren, importieren.
- Danach: Update über die alte APK ohne Datenverlust prüfen (zwei Builds mit gleichem Schlüssel).

### A4 iPhone-PWA
- `navigator.storage.persist()` anfragen und Ergebnis in den Einstellungen anzeigen.
- Hinweis in der App (nur iOS): «Daten liegen nur in Safari. Regelmässig exportieren.» plus gut sichtbarer Export-Knopf.
- Erinnerung in der App, wenn der letzte Export älter als 7 Tage ist (nur Hinweis, kein Push).
- Blocker: HTTPS-Adresse (Cloudflare Pages oder Netlify) muss gewählt werden. Ohne sie läuft die PWA nicht.

### A5 Offline-Test
- Desktop und Android im Flugmodus: Start, Lernkarten, Quiz, Audio, Backup, Export.
- PWA: Service Worker cacht alles (inkl. Schrift Ubuntu, KaTeX-Schriften). Test in Chromium offline.

## Tag 2: Priorität B (Lernwirkung)

### B1 Lernen in der Runde (zuerst, wichtigster Punkt von B)
- «Nicht gewusst»-Karten kommen in derselben Sitzung nach 3–5 anderen Karten wieder, bis sie gewusst sind.
- **FSRS zählt nur die erste Bewertung pro Karte und Tag.** Die Wiederholungen in der Runde ändern den Plan nicht.
- Tests: Karte nicht gewusst → kommt wieder → FSRS-Eintrag nur einmal.

### B2 Warmup (max. 3 Min., überspringbar, in Einstellungen abschaltbar)
- Teil 1 (Hauptsache): 5 schnelle Karten vom Vortag abrufen. Gibt es keine: überspringen.
- Teil 2 (kurz, max. 90 Sekunden): **ein** Mini-Denkspiel, zufällig aus:
  Stroop (15 Durchgänge: Farbe des Wortes wählen), Kopfrechnen (8 Aufgaben), Schulte-Tabelle 5×5 (1 Runde).
- Kein 4×4-Sudoku: zu lang und schwach belegt (siehe Projektbericht Warm-up).
- Warmup-Antworten fliessen nicht in FSRS ein.

### B3 Tagesziel
- Startseite: «Heute fällig: X Karten · ca. Y Min.» und Serie. Tagesziel (Karten) in Einstellungen wählbar.
- Keine Push-Erinnerungen.

## Priorität C: nur wenn Zeit bleibt
- Design-Feinschliff (Abstände, leere Zustände, Fehlermeldungen), Barrierefreiheit (Tastatur, Kontraste, aria-Texte).

## Abschluss
Nach jedem Punkt: Tests grün, FORTSCHRITT.md aktualisieren, committen. Am Ende Installer, APK und PWA neu bauen,
GitHub-Release, in FORTSCHRITT.md «Nächste Schritte» aktualisieren (Checkliste vor der Reise), dann /uebergabe.
