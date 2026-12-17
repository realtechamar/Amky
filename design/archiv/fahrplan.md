# Fahrplan bis zum Launch (Helios arbeitet selbständig durch)

Teamleitung: Claude. Projektleitung entscheidet. Helios programmiert, Redman nur auf Auftrag, nie gleichzeitig.
Regeln: `AGENTS.md`. Aufträge: `design/stufe-2.md` (A, B) und `design/layout-v2.md` (Layout).

## Arbeitsweise für Helios
- Schritte der Reihe nach. Pro Schritt: Tests zuerst (`/test-driven-development`), umsetzen, `/pruefen`,
  FORTSCHRITT.md aktualisieren, committen, pushen. Bei hartnäckigen Fehlern `/systematic-debugging`, beim Layout `/frontend-design`.
- **Nicht anhalten für Kleinigkeiten:** vernünftig entscheiden und die Entscheidung in FORTSCHRITT.md unter
  «Entscheidungen» notieren. **Anhalten und rückfragen nur bei:** neuer Abhängigkeit, Änderung am Datenformat
  lernapp-v1 oder an `material/`/`fortschritt/`, Löschen ausserhalb fester Projektpfade, Passwörtern/Schlüsseln.
  Offene Fragen in FORTSCHRITT.md unter «Nächste Schritte» sammeln und mit dem nächsten Schritt weitermachen.
- Echte Daten in `<Benutzerordner>\LernApp` nie anfassen. Tests nur mit `testdaten/` oder Temp-Ordnern.
- Keine Funktion entfernen, ohne dass sie an einem neuen Ort erreichbar ist.

## Reihenfolge
| # | Schritt | Quelle | Ergebnis |
|---|---|---|---|
| 1 | A2 Export (ZIP + Anki-CSV) | stufe-2.md | |
| 2 | A3 Android-Signatur (wartet auf eigene Secrets; bis dahin vorbereiten, weitermachen) | stufe-2.md | |
| 3 | A4 iPhone-PWA Speicherschutz + Export-Hinweis | stufe-2.md | |
| 4 | A5 Offline-Test | stufe-2.md | **Release v0.2.0** |
| 5 | Layout-Gerüst: Seitenleiste/Tabs, obere Leiste, Logo, Routing | layout-v2.md | |
| 6 | `mastery.ts` + Tests | layout-v2.md | |
| 7 | Start (Themenkacheln mit «fällig», Mit KI lernen) | layout-v2.md | |
| 8 | Kapitelseite (Modus-Kacheln, Vorschau, Kartenliste) | layout-v2.md | |
| 9 | Lern-Bildschirm neu + B1 «Nochmal in derselben Runde» | layout-v2.md, stufe-2.md | |
| 10 | Bibliothek mit Ordnern + Migration von `material/` | layout-v2.md | |
| 11 | Fortschritt (inkl. B3 Tagesziel, Wiederholungsübersicht) | layout-v2.md | |
| 12 | + Erstellen / Import, Info-Seite | layout-v2.md | |
| 13 | Handy-Ansicht (Tabs unten), Hell/Dunkel, Tastatur, Barrierefreiheit (C) | layout-v2.md | **Release v0.3.0** |
| 14 | B2 Warm-up, Aufholmodus, Prüfungsplan | stufe-2.md, layout-v2.md | |
| 15 | Launch-Vorbereitung (siehe unten) | | **Release v1.0.0-rc** |

## Launch-Vorbereitung (Schritt 15)
- Alle Tests grün (Node, Rust, Linux, Android). Kein Absturz mit leeren Daten, mit Testdaten und mit 2000 Karten.
- RAM im Betrieb messen (Ziel < 150 MB) und in FORTSCHRITT.md eintragen.
- Info-Seite und README für neue Nutzer (Installation, erste Schritte, Datenschutz: alles lokal).
- `lerninhalte/` leer lassen: **Die vorinstallierten Inhalte werden selbst hineingelegt** (siehe `lerninhalte/ANLEITUNG.md`).
  Danach: neu bauen, prüfen, dass sie beim ersten Start erscheinen.
- Unter «Nächste Schritte» die Launch-Checkliste schreiben: Inhalte einfügen, echte Geräte testen, iPhone-Adresse,
  Windows-Warnung (unsigniert) erklären, Version v1.0.0 freigeben.
- **v1.0.0 wird nur manuell veröffentlicht.**

## Standard-Entscheidungen (gelten bis auf Widerruf)
- Bewertung: 2 Knöpfe (Nochmal/Gut), 4 als Einstellung.
- «Heute fällig» als Abzeichen auf den Themenkacheln, keine eigene Karte auf Start.
- `tauri-plugin-opener` (Word/Links auf Android öffnen): **erst nach Freigabe**. Bis dahin Hinweis mit Pfad/URL wie heute.
- Wissenskarte (Graph), Quick-Feed: nicht bis zum Launch.
