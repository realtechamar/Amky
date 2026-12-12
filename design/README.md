# Amky Design (Vorlage aus Claude Design)

Diese Dateien sind die freigegebene Design-Vorlage von Amar. In die App übernehmen, nicht 1:1 kopieren:
Die `.dc.html`-Dateien sind Entwürfe aus einem Design-Werkzeug und laufen nicht direkt in Tauri.

## Farben
| Name | Hell | Dunkel |
|---|---|---|
| Hintergrund | #f6e4e9 (hellrot, nicht weiss) | #160407 |
| Fläche (Kacheln, Karten) | #ecccd5 | #2e1018 |
| Fläche weich / ausgewählt | #e3b9c5 | #45172a |
| Linie | #d8a9b6 | #5e2836 |
| Text | #1f1416 | #f7eef0 |
| Nebentext | #57474b | #c9b2b8 |
| Akzent (Burgunderrot, Knöpfe) | #7a1f33 | #7a1f33 |
| Akzent für Rahmen, Links, Zahlen | #7a1f33 | #e07a91 |
| Hellrot (z. B. Schnabel auf dunkel) | #f4e6ea | #f4e6ea |

Etiketten: Importiert #f4e6ea/#7a1f33, Selbst erstellt #eef1f6/#33415c, Vorinstalliert #f6f0e4/#6b4e16 (hell).

## Schrift
Ubuntu (400, 500, 700). Normaler Text 500, Titel und Knöpfe 700. Offline nutzbar machen: Schrift lokal einbinden,
nicht von Google Fonts laden.

## Logo
Dunkler Modus: Logo und Schriftzug «Amky» HELL (#f4e6ea), also die Variante `logo-auf-burgunderrot.svg`.
Heller Modus: Logo burgunderrot (`logo-heller-hintergrund.svg`), Schriftzug #7a1f33.

- `logo-heller-hintergrund.svg`: auf hellem Grund (Schnabel burgunderrot)
- `logo-dunkler-hintergrund.svg`: auf dunklem Grund (Schnabel hellrot)
- `logo-auf-burgunderrot.svg`: auf burgunderrotem Grund, gut als App-Icon
Startseite: Logo 64 px, Schriftzug «Amky» 36 px fett in Akzentfarbe.

## Startseite
1. Oben links Logo + «Amky», oben rechts Umschalter **Hell / Dunkel** (Wahl wird gespeichert).
2. «Was möchtest du lernen?»: Themen als Kacheln, 4 sichtbar, 5. Kachel «Mehr» (zeigt alle, dann «Weniger»).
   Jede Kachel: Name, Kurzinfo, Etikett Importiert / Selbst erstellt / Vorinstalliert. Keine Symbole.
3. Unten links «Eigene Themen»: Importieren, Thema erstellen.
4. Unten rechts «Statistik»: Punkte heute, Trefferquote, Lernzeit, Serie, Link «Alle Statistiken».
5. Fusszeile: Gerätename, Einstellungen.
Ein Klick auf eine Themen-Kachel öffnet die Themenseite.

## Lernablauf (Entwürfe: thema-, klassisch-, pomodoro-, audio-entwurf.dc.html)
Alle Unterseiten: oben links Logo + «Amky» (zurück zur Startseite), oben rechts Knopf «Zurück» (eine Ebene hoch).

1. **Themenseite:** «Wie willst du lernen?» mit drei grossen Karten: **Klassisch**, **Pomodoro-Technik**, **Audio**.
2. **Klassisch:** Auswahl **Lernkarten** oder **Quiz**, ohne Zeitdruck.
3. **Pomodoro-Technik:** gleiche Auswahl Lernkarten / Quiz, oben ein Timer:
   4 Runden à 25 Min. lernen, je 5 Min. Pause, nach 4 Runden 15 Min. Pause. Der Timer läuft beim Wechsel
   zwischen Lernkarten und Quiz weiter. Am Ende einer Phase ein dezenter Hinweis (kein lauter Ton).
4. **Audio:** pro Audio: Titel, Dateiname, Fortschrittsbalken mit Zeit, Knöpfe «10 s zurück», «Abspielen»,
   «10 s vor», «Herunterladen». Darunter Link «Neues Audio in Google AI Studio erstellen».
