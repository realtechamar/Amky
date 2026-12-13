# Layout v2 (verbindlich, von Amar freigegeben am 13.12.2026)

**Sichtbare Vorlage:** `design/layout-v2-entwurf.html` im Browser öffnen (Start, Bibliothek, Kapitelseite, Handy, Hell/Dunkel).
Richtung: wie Quizlet, aber moderner, ohne Werbung, offline. Farben, Schrift, Logo nach `design/README.md`.
Keine neuen Abhängigkeiten ohne Rückfrage (kein UI-Framework, keine Chart- oder Graph-Bibliothek).

## Rahmen
- **Desktop/Tablet (≥ 760 px):** Seitenleiste links, oben eine Leiste.
  - Seitenleiste: originales Pfau-Logo **ca. 60 px** + Schriftzug «Amky» **ca. 30 px** (Logo immer grösser).
    Hell: `logo-heller-hintergrund.svg`, dunkel: `logo-auf-burgunderrot.svg`.
  - Einträge: **Start · Bibliothek · Fortschritt · + Erstellen / Import · Info**.
  - Ganz unten: «Gerät: <Gerätename>» und «Einstellungen».
  - Obere Leiste: grosse Suche in der Mitte (Taste «/»), rechts der Umschalter **Hell / Dunkel**.
- **Handy (< 760 px):** Tabs unten: Start · Bibliothek · **(+)** · Fortschritt · Info. Oben Logo, Suche, Hell/Dunkel.
- Lernen (Karteikarten, Quiz, Audio, Spiele) läuft im **Vollbild ohne Leisten**, «X» oben links beendet.
- Stil: Karten mit 16 px Rundung, weicher Schatten, Raster 8 px, Schriftgrössen 14/16/20/28 px. Burgunderrot nur für
  die Hauptaktion pro Seite. Übergänge 150–250 ms, nur transform/opacity, `prefers-reduced-motion` beachten.

## Start
Keine Begrüssung, keine Serie.
1. **«Was möchtest du lernen?»**: Themenkacheln (Name, Kurzinfo, Etikett, Beherrschungsbalken, Abzeichen «X fällig»).
   Themen mit fälligen Karten zuerst. 4 sichtbar, 5. Kachel «Mehr» (zeigt alle, dann «Weniger»).
   Klick: Thema → Unterthema → Kapitel (höchstens 3 Ebenen).
2. **«Mit KI lernen»**: die 4 Schritte aus `src/ai-guide.ts`, Knöpfe «Prompt kopieren», «Prompt ansehen», «Importieren».

## Kapitelseite (gilt auch für Unterthema und Thema: zeigt alles darunter)
1. Pfad (Thema › Unterthema), Titel, Etikett, «40 Karten · 12 Quizfragen · 1 Audio», Menü «…»
   (Bearbeiten, Verschieben, Exportieren, Löschen mit Bestätigung).
2. Modus-Kacheln (2 Reihen à 4): **Karteikarten · Quiz · Mix · Audio · Memory · Lückentext · Ranked · Pomodoro**.
   Leere Modi ausgegraut, nicht versteckt.
3. Grosse Karten-Vorschau auf der Seite: Klick oder Leertaste dreht (300 ms), Pfeile ‹ › blättern, «3 / 40», Vollbild.
4. Beherrschung: Neu · Lernen · Sicher · Gemeistert mit Zahl.
5. Liste aller Karten (Begriff | Antwort), Stift zum Bearbeiten, Filter «Nur schwierige».

## Bibliothek (Materialien des Nutzers, in Ordnern)
- Kopf: «Bibliothek» + Knopf **«+ Hinzufügen»** mit Menü: «Vom Gerät hochladen ›» (PDF, Word, Foto, Audio),
  «Link hinzufügen» (YouTube, Web), «Textinhalt hinzufügen», «Neuer Ordner».
- **Ordner-Kacheln.** Am Anfang genau 4: **YouTube-Links · Dateien · Audio · Websites**, dazu «+ Neuer Ordner».
  «Dateien» = PDF, Word, Fotos, Notizen.
- Klick auf Ordner: Inhalt darunter als Liste (Symbol, Name, Info, «…»: Öffnen, Umbenennen, Verschieben, Löschen mit Bestätigung).
- Automatisch einsortieren: youtube.com/youtu.be → YouTube-Links, andere Links → Websites, MP3/WAV → Audio, Rest → Dateien.
- Öffnen: PDF, Foto, Audio, Notiz in der App. Word und Links mit dem System. Offline sind Links nicht erreichbar:
  Hinweis «offline nicht verfügbar».
- Speicherung im bestehenden `material/`. Bestehendes Material muss weiter erscheinen (Migration in den Ordner
  «Dateien»/«Websites»/…). Formatänderung vorher mit Amar absprechen.

## Fortschritt
- 4 Zahlen: Neu, Lernen, Sicher, Gemeistert. Serie, Lernzeit, Trefferquote.
- Kalender 12 Wochen (Kästchen), Balken «Wiederholungen pro Tag» (30 Tage), nur CSS/SVG.
- Wiederholungsübersicht: heute fällig, morgen, diese Woche. Prüfungsplan: Datum pro Thema → «X Karten/Tag».

## + Erstellen / Import
Importieren (lernapp-v1, mit Ordnerwahl), Thema erstellen (Editor), Mit KI erstellen (Prompt), Export (aus A2).

## Info
Kurze Anleitung: Was ist Amky, wie lerne ich (Karteikarten/FSRS, Quiz, Modi), wie erstelle ich Inhalte mit KI,
wo liegen meine Daten, Backups und Export, Tastenkürzel. Version anzeigen.

## Beherrschung (eine Funktion `src/mastery.ts`, mit Tests)
Neu = nie gelernt · Lernen = Stabilität < 7 Tage · Sicher = 7–30 Tage · Gemeistert = > 30 Tage.
Farben: Neu grau (#c9b2b8 / dunkel #5e2836), Lernen #e07a91, Sicher #b8485f, Gemeistert #7a1f33.

## Lern-Bildschirm (Karteikarten)
Oben «X», «3 / 20», Balken. Mitte Karte. «Antwort zeigen» (Leertaste). Bewertung **Nochmal (1) · Gut (2)**;
vier Stufen nur als Einstellung. «Nochmal» → Karte kommt in derselben Runde wieder (FSRS zählt nur die erste Bewertung).
Ende: Zusammenfassung + «Weiter mit fälligen Karten» oder «Fertig».
