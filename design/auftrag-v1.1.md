# Auftrag für Helios: v1.1 (Audio-Fix, schneller KI-Workflow, Lernmethode «Tippen»)

Stand 15.12.2026, Teamleitung Claude, freigegeben von Amar. **Redman arbeitet währenddessen nicht am Code (aufgespart für spätere Aufgaben).**
Vorher lesen: AGENTS.md, FORTSCHRITT.md, design/layout-v2.md. Regeln wie immer: Amars Daten in LernApp nie anfassen,
Tests mit `testdaten/`, keine neuen Abhängigkeiten ohne Rückfrage, bestehende lernapp-v1-Dateien bleiben gültig.
Reihenfolge 1 → 2 → 3. Nach jedem Teil: Tests, FORTSCHRITT.md, Commit.

## 1. Bug: Audio auf der Kapitelseite (zuerst)
Ist: Die Kachel «Audio» ist ausgegraut, wenn das Kapitel/Thema kein Audio hat (`src/topic.ts`, `modeTile(... hasAudio ...)`).
Man kann dort kein Audio hochladen.
Soll:
- Kachel «Audio» ist **immer klickbar**. Ohne Audio öffnet sie die Audio-Ansicht mit leerem Zustand:
  Knopf **«Audio hochladen»** (MP3/WAV) und, sobald Teil 2 fertig ist, **«Vorlesen lassen»**.
- Auf Thema-/Unterthema-Ebene: zuerst Kapitel wählen, dann hochladen.
- Hochladen nutzt dieselbe Logik wie der Editor (Audio ersetzen/hinzufügen), keine doppelte Speicherlogik.
- Tests: Kapitel ohne Audio → hochladen → Audio spielbar → Kachel zeigt Audio. Desktop, Android, PWA.

## 2. Schneller KI-Workflow (Entscheid 15.12.2026, ersetzt die alte Fassung)
Ein Weg ohne API, endet im normalen Import (`src/format.ts` prüft immer, auch KI-Ausgaben: Vertrauensgrenze).

### 2a. Format: zwei optionale Felder in lernapp-v1 (rückwärtskompatibel, von Amar erlaubt)
```json
"script": "Sprechtext als Fliesstext, 3-5 Minuten ...",
"typing": ["DNS = Domain Name System", "VM = virtuelle Maschine"]
```
Fehlen sie, funktioniert alles wie bisher. `format.ts` prüft sie (script: String ≤ 8000 Zeichen; typing: Liste, je ≤ 120 Zeichen).
AGENTS.md (Importformat) und `lerninhalte/ANLEITUNG.md` ergänzen.

### 2b. Standardweg ohne Schlüssel: «Mit KI erstellen» (jede KI, keine neue Abhängigkeit)
1. Nutzer tippt Thema (oder fügt Lernstoff ein), wählt ChatGPT, Claude oder Gemini.
2. Amky kopiert den fertigen Prompt (mit Thema) in die Zwischenablage und öffnet die KI im Browser
   (ChatGPT: `https://chatgpt.com/?q=<Prompt>` wenn kurz genug; sonst nur die Startseite, Prompt liegt in der Zwischenablage).
3. Zurück in Amky: grosses Feld **«KI-Antwort hier einfügen»** (Strg+V / lange drücken → Einfügen). Beim Einfügen sucht Amky
   den JSON-Block (auch in ```json … ```), prüft ihn und zeigt «Thema erkannt: X Karten, Y Quiz → Importieren».
- Kein Clipboard-Plugin (automatisches Auslesen bei jedem Fensterwechsel würde auch fremde Inhalte wie Passwörter lesen),
  kein Deep-Link, kein `#import`-Link (öffnet im Browser statt in der App, getrennter Speicher).
- Optional: Einstellungen → «Eigener KI-Link» (z. B. ein Custom GPT oder Gemini-Gem, das Amar mit dem Prompt anlegt).
  Ist er gesetzt, öffnet «Mit KI erstellen» diesen Link und kopiert nur das Thema. Kein Code für die KI selbst.

### 2c. Kein API-Schlüssel
Entscheid Amar 15.12.2026: **keine API-Anbindung**, kein Schlüssel in Amky. Nur der Weg 2b.

### 2d. Vorlesen ohne Audiodatei
- Wo `speechSynthesis` vorhanden ist (Windows, iPhone): «Vorlesen» mit Pause und Tempo. Sonst (Android, Ubuntu): Sprechtext
  anzeigen + «Audio hochladen». Keine native TTS-Brücke.
- Überall Knopf **«Studio-Audio erstellen»**: kopiert `script` in die Zwischenablage und öffnet Google AI Studio (Speech).
  Die heruntergeladene Datei kann man auf die Audio-Ansicht ziehen oder über «Audio hochladen» hinzufügen.

### 2e. Prompt (`design/ki-anleitung.md` ersetzen)
- Nutzer schreibt nur das Thema oder fügt Lernstoff ein. Die KI fragt nicht zurück.
- Ausgabe: genau ein JSON-Codeblock lernapp-v1 mit cards (ca. 20), quiz (ca. 10), typing (10–15), script (3–5 Min.).
- Alle bisherigen Regeln (ids, back kurz, typing eindeutig, choice genau 4, KaTeX, Backticks). Nur gesicherte Inhalte.

## 3. Neue Lernmethode «Tippen» (wie keybr)
Zweck: Kurze Definitionen und Merksätze durch Abtippen einprägen und gleichzeitig Tippen üben.
- Quelle: Feld `typing` des Kapitels. Fehlt es: aus Karten bilden, deren `front` und `back` je ≤ 60 Zeichen sind
  (`front = back`). Gibt es nichts: Kachel ausgegraut.
- Ansicht (Vollbild wie die anderen Modi): eine Zeile gross, Zeichen für Zeichen tippen. Richtig = Textfarbe,
  falsch = rot markiert, Cursor sichtbar. Backspace erlaubt. Nach jeder Zeile nächste Zeile.
- Anzeige: Tempo (WPM), Genauigkeit (%), Fortschritt «4 / 15». Ende: Zusammenfassung + Zeilen mit den meisten Fehlern
  zum Wiederholen.
- Einstellungen: Gross-/Kleinschreibung streng ja/nein, Reihenfolge gemischt ja/nein.
- Fliesst **nicht** in FSRS ein. Ergebnisse (WPM, Genauigkeit pro Tag) in den eigenen Fortschritt, Anzeige in «Fortschritt».
- Modus-Kachel «Tippen» auf der Kapitelseite neben Lückentext.
- Desktop zuerst. Auf Handy/iPhone mit Bildschirmtastatur prüfen (Eingabefeld fokussiert, kein Zoom auf iOS: font-size ≥ 16 px).
- Tests: Bewertung Zeichen für Zeichen, WPM-Berechnung, Bildung aus Karten.

## Abschluss
Installer, APK, PWA neu bauen, Release **v1.1.0-rc**, FORTSCHRITT.md «Für Amar» (was er testen soll), /uebergabe.

## Ohne Unterbrechung (Entscheid Amar 15.12.2026)
Helios erledigt **alle drei Teile am Stück, ohne Rückfragen und ohne auf Amar zu warten.**
- Offene Fragen: vernünftig selbst entscheiden und in FORTSCHRITT.md unter «Entscheidungen» eintragen.
- **Nie warten, nie anhalten.** Was Amar entscheiden muss, in «Für Amar» sammeln und weitermachen.
- **Weiterhin tabu, auch ohne Rückfrage:** neue Abhängigkeiten (stattdessen ohne lösen), Änderungen an `material/`- und
  `fortschritt/`-Format, Amars echte Daten in `C:\Users\amarm\LernApp`, Löschen ausserhalb fester Projektpfade,
  Schlüssel/Passwörter. Wenn etwas davon nötig wäre: weglassen, Hinweis in «Für Amar», weitermachen.
- Tests, die Amars Gerät brauchen (echtes Handy, Ton), als «von Amar zu testen» markieren statt zu blockieren.
- Am Ende: Release v1.1.0-rc bauen und veröffentlichen, FORTSCHRITT.md vollständig aktualisieren, committen, pushen.
