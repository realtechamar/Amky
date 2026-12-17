# Fortschritt

## Stand

**17.12.2026 – Repo für die Veröffentlichung vorbereitet & auf GNU GPL v3 (`GPL-3.0-only`) umgestellt (weiterhin privat):** Vollständige Sicherung vorab angelegt, alle versionierten Dateien von persönlichen Spuren gesäubert (`realtechamar` bleibt), gesamter Git-Verlauf auf Geheimnisse und historische Spuren geprüft (0 echte Geheimnisse). Lizenz vollständig von MIT auf **GNU GPL v3 (`GPL-3.0-only`)** umgestellt (`LICENSE`, `NOTICE`, `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json` inkl. `.deb`-Metadaten, `README.md`, `src/info-view.ts`, `.github/workflows/release.yml` inkl. Arch-PKGBUILD & Release-Texte) und alle 61 npm- sowie 410 Cargo-Abhängigkeiten auf GPL-3.0-Verträglichkeit geprüft. Version `1.0.0` mit allen 6 Installationspaketen bleibt unverändert bereit. **Manuell offen:** Entscheiden, ob der Git-Verlauf unverändert bleibt, und das Repo selbst auf «Public» stellen (siehe **«Nächste Schritte (manuell)»**).

Regeln und Reihenfolge stehen in [AGENTS.md](AGENTS.md).

## Fertig

### Schritt 1: Import und Speichern
- Grundgerüst mit Tauri 2, TypeScript und Vite.
- `src/format.ts`: prüft `lernapp-v1` und meldet alle Fehler mit Fundstelle.
- `src-tauri/src/storage.rs`: speichert Kapitel im Datenordner. Der Pfad ist in der App änderbar
  und steht pro Gerät in `datenordner.txt` im Einstellungsordner der App.
- `src/conflict.ts`: Kapitel schon vorhanden? Gleich: behalten. Nur Ergänzungen: ersetzen. Würde sich Gespeichertes
  ändern oder ist die gespeicherte Datei beschädigt: nachfragen.

### Schritt 2: Navigation mit Ordnern
- `src/library.ts`: lädt alle Kapitel, gruppiert sie nach Thema → Unterthema → Kapitel und findet
  `id`s, die in mehreren Kapiteln vorkommen.
- `src/home.ts`: Startseite mit Ordnern, Pfad zum Zurückgehen und drei Lernmethoden pro Zeile.
- `src/import.ts`: der Import, vorher in `main.ts`. `src/main.ts` wechselt nur noch die Ansichten.

### Schritt 3: Lernkarten mit FSRS
- `src/cards.ts`: Wiederholungsplan mit ts-fsrs, fällige Karten, Ablauf einer Runde.
- `src/progress.ts`: Fortschrittsdateien prüfen und zusammenführen.
  Jedes Gerät schreibt nur `fortschritt/<Gerätename>.json`, gespeichert wird nach jeder Bewertung.
- `src/cards-view.ts`: Auswahl der Richtung, Runde, Ergebnis.
- `src/text.ts` und `src/render.ts`: Code, Formeln (KaTeX) und Bilder in Kartentexten.

### Schritt 4: Quiz
- `src/quiz.ts`: Bewertung (Tippantwort 1:1, Auswahl nur mit genau den richtigen Optionen) und Punkte.
- `src/quiz-view.ts`: Länge wählen (10, 20, alle), Fragen der Reihe nach, Auswertung am Ende.

### Schritt 5: Punkte und Statistiken
- `src/progress-store.ts`: liest und ändert den Fortschritt für alle Lernmethoden, Änderungen nacheinander.
- `src/stats.ts`: Punkte, Trefferquote, Lernzeit und Serie aus den gespeicherten Tagen.
- `src/stats-view.ts`: Tabelle für heute, 7 Tage und gesamt, erreichbar über „Statistik“ auf der Startseite.

### Schritt 6: Audio
- `src/audio-view.ts`: Play/Pause, 10 Sekunden vor und zurück, Fortschrittsbalken, Kapitel der Reihe nach.
- „Herunterladen“ fragt mit dem Tauri-Plugin dialog nach dem Speicherort.
- Link zu Google AI Studio (TTS), öffnet sich im Standardbrowser.
- `audio` wird beim Import geprüft: Pfad in `audio/`, Endung `.mp3`.

### Schritt 7: Design und Tastenkürzel
- `src/shortcuts.ts`: Leertaste = umdrehen (bei Audio Play/Pause), 1 = nicht gewusst, 2 = gewusst.
  Enter = absenden macht das Formular selbst. Die Kürzel stehen auf den Knöpfen.
- Lernkarten sehen aus wie echte Karten und drehen sich in 300 ms um (nur CSS). Bei
  `prefers-reduced-motion` wechselt die Seite ohne Bewegung.

### Neues Design nach `design/README.md`
- **Farben, Schrift, Logo:** Farben in `src/styles.css` (hellroter Hintergrund, rötere Kacheln; dunkel mit hellem Logo),
  Ubuntu lokal in `src/schrift/`. `src/theme.ts`: Umschalter Hell/Dunkel.
- **App-Icons:** `npm run icons` erzeugt alle aus `design/logo-auf-burgunderrot.svg` (`scripts/icons.ts`, benutzt
  `tauri icon`): Windows, Linux, Android (mit eigenem Vordergrund und einfarbiger Fassung) und iPhone.
- **Rahmen:** `src/shell.ts` zeigt jede Seite mit Logo (zur Startseite) und „Zurück“ (eine Ebene hoch).
- **Startseite** (`src/home.ts`): Themen als Kacheln mit „Mehr“, Eigene Themen, Statistik, Fusszeile.
  Datenordner und Gerätename sind jetzt unter „Einstellungen“ (`src/settings.ts`).
- **Ordnerseiten** (`src/topic.ts`): Thema → Unterthema → Kapitel, auf jeder Ebene „Hier lernen“ für alles darunter.
- **Pomodoro-Technik:** `src/pomodoro.ts` (Phasen und Uhr), `src/pomodoro-view.ts` (Timer gross oder als Leiste).
- **Audio** (`src/audio-view.ts`): eine Karte pro Audio.
- **Thema erstellen und Kapitel bearbeiten** (`src/editor-view.ts`, ein Editor für beides): Ordner
  (`src/folder-picker.ts`), Name, Audio, Karten, Tippfragen und Auswahlfragen, gespeichert als `lernapp-v1`. Beim
  Bearbeiten bleiben alle `id`s, also auch der Fortschritt.
- **Bearbeiten, Verschieben, Löschen** (`src/manage-view.ts`): Themen und Unterthemen umbenennen, Unterthemen und Kapitel
  verschieben, alles löschen, auch Importiertes und Vorinstalliertes. Gelöscht wird erst nach einer Bestätigung.
- **Import mit „Wohin?“** (`src/import.ts`): Pro Lerndatei wählt man Thema und Unterthema, vorausgewählt ist, was in der
  Datei steht.

### Windows-Installer
- `npm run tauri build -- --bundles nsis` erstellt `src-tauri/target/release/bundle/nsis/Amky_<Version>_x64-setup.exe`
  (2.6 MB, deutsch, nur für den angemeldeten Benutzer, ohne Administratorrechte).
- Noch nicht ausprobiert: Installation und Deinstallation selbst.

### Fortschritt zurücksetzen
- Auf jeder Themenseite für den Inhalt dieser Ebene, in den Einstellungen für alles. `src/reset.ts` fragt immer nach.
- `src/progress.ts`: Gespeichert wird nur der Zeitpunkt (`resets` in der Fortschrittsdatei). Ältere Stände zählen auf
  allen Geräten nicht mehr. Es wird keine Datei gelöscht.

### Eigene Lerninhalte mitliefern
- `lerninhalte/`: Ordner für eigene vorinstallierte Lerndateien, MP3 und Bilder, mit Anleitung. Zurzeit leer. Redmans 17 Lektionen sind
  entfernt (im Git-Verlauf noch zu finden).
- `src/lesson-prepare.ts` prüft den Ordner beim Bauen und ordnet Audios und Bilder zu. Fehler brechen den Bau ab.
- `src/lessons.ts` kopiert alles beim ersten Start in den Datenordner. Korrigiert ein Update eine Datei, wird sie
  ersetzt, ausser sie wurde von Hand geändert. Gelöschtes kommt nicht zurück, Verschobenes nicht doppelt.

### iPhone-Version (PWA)
- `npm run build` erzeugt in `dist/` dieselbe Oberfläche für den Browser, mit Manifest, Icons (`public/`) und
  Service Worker (`src/service-worker.js`). Nach dem ersten Öffnen läuft sie offline.
- `src/storage-web.ts`: dieselben Befehle wie in Rust, gespeichert in IndexedDB unter denselben Pfaden.
  `src/platform.ts` entscheidet, wo die App läuft.
- **Import** nimmt jetzt mehrere Dateien auf einmal, auch MP3 und Bilder, auf allen Geräten. Sie kommen dorthin, wo ein
  Kapitel sie erwartet. Auf dem iPhone geht das über die Dateien-App.
- Geprüft in Chromium und WebKit (Browserkern von Safari) in iPhone-Grösse, in Chromium auch bei beendetem Server.
  Nicht geprüft: echtes iPhone.

### Android
- Dieselbe App mit Tauri. Die Daten liegen im eigenen Ordner der App (`Documents/LernApp`).
- Die Zurück-Taste führt auf jeder Ebene eine Seite hoch und schliesst auf der Startseite die App. Das macht
  `src-tauri/android/MainActivity.kt` zusammen mit `window.amkyBack` (`src/shell.ts`). Der Bau auf GitHub kopiert die
  Datei nach `tauri android init` an ihren Platz. `onBackButtonPress` von Tauri wirkt nicht mehr, sobald Android die
  Ansicht neu aufbaut, z. B. nach dem Ändern der Schriftgrösse: Dann schloss „Zurück“ die App.

### Linux (Ubuntu und Xubuntu)
- Ein `.deb` für beide. Der Vorschlag für den Gerätenamen endet auf „Ubuntu“ oder „Xubuntu“.

### Bau und Tests auf GitHub
- `.github/workflows/apps.yml`, von Hand gestartet (`gh workflow run apps.yml`): baut `.deb` und APK.
- `scripts/linux-test.py` bedient die installierte App auf Ubuntu und Xubuntu, je 24.04 und 26.04, Xubuntu mit echter
  XFCE-Sitzung. `scripts/android-test.py` bedient sie im Emulator.

### Geprüft für v0.1.0
- **Windows:** gebaute App mit Testkennung: Import (MP3 mit 10 MB in 5 s), Audio, Karten, Quiz mit Pomodoro, Erstellen,
  Verschieben, Zurücksetzen, Neustart, mitgelieferte Inhalte. Nicht geprüft: das Installieren selbst.
- **Ubuntu und Xubuntu, 24.04 und 26.04:** Paket installiert, Gerätename, Karten, Verschieben, Audio.
- **Android (Emulator):** Import über die Dateiauswahl, Karten, Zurück-Taste, Audio, Herunterladen, Neustart.
- **iPhone-Version:** in Chromium und WebKit in iPhone-Grösse, offline nur in Chromium. WebKit spielt die MP3 in der
  Testumgebung nicht ab, das zeigt erst ein echtes iPhone.

### Update nach der Reise: Ranked-Modus, Mix-Modus und Minispiele (Helios, 13.12.2026)
- **Ranked-Modus** (`src/ranked.ts`, `src/ranked-store.ts`, `src/ranked-view.ts`): Eigener Modus neben Klassisch,
  Pomodoro und Audio. Einstellbares Zeitlimit pro Frage (Standard 10 s; 5/10/15/20/30 s), Basis-, Tempo- und
  Serien-Bonus, Ränge (Bronze, Silber, Gold, Diamant) gegen lokal gespeicherte Bestwerte. Ändert FSRS nicht; falsch
  beantwortete oder abgelaufene Karten werden für das normale Lernen ganz vorne vorgemerkt (`dueCards` in `src/cards.ts`,
  `src/cards-view.ts`).
- **Mix-Modus (Interleaving)** (`src/mix.ts`, `src/mix-view.ts`): Karten aus mehreren Themen oder Unterthemen
  abwechselnd mischen, erreichbar von der Startseite und von jeder Ordnerseite. Der normale Ablauf unter «Klassisch»
  bleibt ungemischt.
- **Minispiele** (`src/memory.ts`, `src/cloze.ts`, `src/games-view.ts`): Nutzen die bestehenden Karten ohne neue Inhalte.
  **Memory** ordnet Vorder- und Rückseite als Paare zu (4, 6 oder 8 Paare); **Lückentext** blendet Code-Teile oder
  Inhaltswörter aus der Antwort aus (Formeln und Bilder bleiben heil), inkl. Tipp-Funktion.
- **Tests:** `tests/ranked.test.ts`, `tests/mix.test.ts`, `tests/games.test.ts` (gesamt 61 Node-Tests, 11 Rust-Tests).
  Oberfläche gebaut (`vite preview`) im Browser geprüft: Hell/Dunkel, Import, Mix-Modus, Ranked-Modus inkl. Vormerken,
  Memory und Lückentext ohne Konsolenfehler.

### Version 0.1.4: Fünf `/pruefen`-Verbesserungen, Material-Bereich & zweigeteilte Ordnerseite (Helios, 13.12.2026)
- **Fünf Verbesserungen aus `/pruefen`:**
  1. Import-Bestätigung (`src/import.ts`, `src/styles.css`): gespeicherter Pfad als einzeiliger `<code>`-Block mit Ellipsis und Tooltip.
  2. Startseiten-Statistik (`.bereich.breit .werte`): gleichmässige 4-Spalten-Aufteilung auf Desktop.
  3. Mobile Kopfzeile (`max-width: 40rem`): Logo und Hell/Dunkel-Umschalter bleiben auf schmalen Bildschirmen in einer Zeile.
  4. Abgebrochene «Nicht gewusst»-Karten (`src/cards-view.ts`, `src/mix-view.ts`, `src/ranked-store.ts`): werden vorgemerkt,
     damit sie auch nach vorzeitigem Verlassen einer Runde unter «Fällige lernen» bleiben, bis sie einmal gewusst wurden.
  5. Code-Splitting (`src/render.ts`): `highlight.js` und `katex` werden erst bei Bedarf dynamisch geladen; das Start-Bundle
     schrumpft von 527 kB auf 112 kB (keine Vite-Chunk-Warnung mehr). Leere `role="alert"`-Elemente ausgeblendet.
- **Zweigeteilte Themen- und Unterthemen-Seite (`src/topic.ts`):**
  - Links: Unterthemen bzw. Kapitel mit höchstens 2 sichtbaren Kacheln, 3. Kachel «Mehr»/«Weniger» und Live-Suchfeld ab 3 Einträgen.
  - Rechts: **Material** (`src/material.ts`, `src/material-view.ts`): PDFs und andere Dateien (kopiert nach `material/dateien/`,
    öffnen mit dem Standardprogramm), Links (`http`/`https`, öffnen im Browser, nicht eingebettet) sowie Notizen/Quellen.
    Jeder Eintrag lässt sich bearbeiten und mit Bestätigung löschen; gespeichert als eine kleine JSON-Datei pro Eintrag
    (`material/<id>.json`) für konfliktfreies Syncthing.
  - Umbenennen, Verschieben und Löschen (`src/manage-view.ts`) nehmen Materialien und deren Dateien mit; Ordner mit Material
    bleiben auch ohne Kapitel sichtbar (`foldersIn` in `src/library.ts`).
- **Audit Import, Bearbeiten, Verschieben & Löschen:**
  - `parseChapter` (`src/format.ts`) entfernt jetzt überall ein optionales UTF-8-BOM (wichtig für selbst gespeicherte `.json`-Dateien unter Windows).
  - Ordnerwähler (`src/folder-picker.ts`) berücksichtigt auch reine Material-Ordner; Löschen des letzten Kapitels bleibt im Ordner,
    wenn dort noch Material liegt; Audio-Hinzufügen im Editor markiert den Entwurf sauber als geändert.
- **Tests:** 67 Node-Tests (`tests/material.test.ts` neu, BOM-Test in `tests/format.test.ts`), 12 Rust-Tests, `npm run build`
  und vollständiger Browser-Test der gebauten v0.1.4-App (Mobil-Header, 4-Spalten-Statistik, Import-Pfad, abgebrochene Karte,
  2 Kacheln + Mehr + Suche, Material Link/Notiz/Datei + Bearbeiten/Löschen, Umbenennen inkl. Material) ohne Konsolenfehler.

### Stufe 2 · A1 Automatische Backups (Helios, 13.12.2026)
- **Automatisches tägliches Backup** (`src/backup.ts`, `src/main.ts`): Beim Start höchstens 1× pro Tag automatisch
  (sobald mindestens ein Kapitel vorhanden ist) eine datierte Kopie von `inhalte/` und `fortschritt/` (ohne Audio,
  ohne Material, ohne `.stversions`).
- **Speicherort ausserhalb von LernApp:** Auf Desktop/Android in `<AppData>/backups/amky-JJJJ-MM-TT-HHMM.zip`
  (`src-tauri/src/backup.rs`), damit Syncthing Backups nicht mitkopiert; in der PWA in IndexedDB unter `backups/`
  (`src/storage-web.ts`).
- **Rotation (14 behalten):** Behält die 14 neuesten Backups; gelöscht werden ausschliesslich Dateien im Backup-Ordner,
  die exakt dem Muster `amky-JJJJ-MM-TT-HHMM.zip` (optional `-SS`) entsprechen. Fremde Dateien bleiben unberührt.
- **Einstellungen (`src/settings.ts`):** Neuer Bereich «Backups» mit Speicherort, Knopf «Backup jetzt», Liste aller
  Backups (Datum, Dateiname, Grösse) und «Wiederherstellen» mit Bestätigung. Vor jedem Wiederherstellen wird
  automatisch zuerst ein Backup des aktuellen Stands angelegt; Zip-Slip und beschädigte Archive werden abgelehnt.
- **Tests (TDD):** 7 neue Node-Tests (`tests/backup.test.ts`, gesamt 74/74 grün), 4 neue Rust-Tests in Temp-Ordnern
  (Backup erstellen, Rotation 15 → 14, Wiederherstellen inkl. Sicherheits-Backup, Zip-Slip-Schutz; gesamt 16/16 grün),
  `npm run build` (114 kB Start-Bundle) und kompletter Browser-Durchlauf (Backup jetzt, Umbenennen, Wiederherstellen inkl.
  Sicherheits-Backup, Reload am selben Tag ohne Doppel-Backup, Hell/Dunkel, 0 Konsolenfehler).

### Stufe 2 · A2 Export (Helios, 13.12.2026)
- **Amky-ZIP (`lernapp-v1`) & Anki-CSV** (`src/export.ts`, `src/export-view.ts`): Export pro Kapitel, Unterthema, Thema
  (`src/topic.ts`) oder für alle Themen (`src/settings.ts`). ZIP enthält die Kapitel-JSONs, verknüpfte Bilder und auf Wunsch
  die Audios. Anki-CSV schreibt `Vorderseite;Rückseite` in UTF-8 mit Semikolon und korrektem Quoting.
- **ZIP-Re-Import (`src/import.ts`):** «Importieren» nimmt jetzt direkt `.zip`-Dateien entgegen, entpackt alle Kapitel-JSONs
  samt Medien (mit Zip-Slip-Schutz) und führt sie durch den normalen «Wohin?»- und Konflikt-Ablauf.
- **Speichern auf allen Plattformen:** Desktop/Android über `save_export_file` (`src-tauri/src/storage.rs`, Dialog +
  `tauri_plugin_fs`), iPhone-PWA über «Teilen» (`navigator.share`) direkt in die Dateien-App (`src/storage-web.ts`).
- **Tests (TDD):** 6 neue Node-Tests (`tests/export.test.ts`, inkl. Export→Import-Roundtrip, CSV-Sonderzeichen, Zip-Slip und
  7-Tage-Export-Erinnerung; gesamt 80/80 grün), 16/16 Rust-Tests, `npm run build` (119 kB Start-Bundle).

### Stufe 2 · A3 Android-Signatur (vorbereitet, wartet auf eigene Secrets, 13.12.2026)
- `.github/workflows/apps.yml` signiert bereits automatisch mit `ANDROID_KEYSTORE` und `ANDROID_KEYSTORE_PASSWORD`
  (`zipalign -P 16` + `apksigner`), sobald die Secrets angelegt sind (aktuell noch keine GitHub-Secrets hinterlegt).
- `README.md` ergänzt um den Windows-PowerShell-Befehl für `gh secret set` sowie die klare 4-Schritte-Migration beim
  Schlüsselwechsel (zuerst exportieren → deinstallieren → neue APK installieren → importieren).

### Stufe 2 · A4 iPhone-PWA Speicherschutz & Export-Erinnerung (Helios, 13.12.2026)
- **Speicherschutz (`src/platform.ts`, `src/settings.ts`, `src/main.ts`):** Fragt `navigator.storage.persist()` beim Start
  und in den Einstellungen an und zeigt den aktuellen Status verständlich an (aktiv / nicht zugesagt / nicht unterstützt).
- **iOS-Hinweis & 7-Tage-Export-Erinnerung (`src/main.ts`, `src/export.ts`):** Auf iPhone/iPad erscheint der Hinweis
  «Daten liegen nur in Safari. Regelmässig exportieren.» mit direktem Knopf «Jetzt exportieren». In der PWA erinnert ein
  dezenter Hinweis (kein Push) ab 7 Tagen ohne Export; das letzte Export-Datum steht zusätzlich in den Einstellungen.
- **Tests:** 80/80 Node-Tests (`tests/export.test.ts` inkl. `formatLastExport` & `isExportReminderDue`), `npm run build`
  (`121 kB` Start-Bundle), 16/16 Rust-Tests.

### Stufe 2 · A5 Offline-Test & Meilenstein v0.2.0 (Helios, 13.12.2026)
- **Service Worker (`dist/sw.js`):** Cacht automatisch alle 49 Offline-Ressourcen (HTML, CSS, alle JS-Chunks inkl. lazy
  geladener `katex`-/Highlighter-Bundles, alle 6 Ubuntu-`.woff2`-Schriften, alle 20 KaTeX-`.woff2`-Schriften, Icons, Manifest).
- **Echter Offline-Test in Chromium (beendeter Server auf Port 1423):** Kompletter Reload ohne laufenden Server mit Status
  `200` aus dem Cache; Startseite (Ubuntu-Schrift), Lernkarten inkl. KaTeX-Formel ($a^2+b^2=c^2$), Quiz, Backup («Backup jetzt»)
  und Export («Amky-ZIP») liefen 100 % offline mit 0 Konsolenfehlern.
- **Release veröffentlicht:** [v0.2.0](https://github.com/realtechamar/Amky/releases/tag/v0.2.0) mit
  `Amky_0.2.0_Windows-Setup.exe`, `Amky_0.2.0_Android.apk`, `Amky_0.2.0_amd64.deb` und `Amky_0.2.0_iPhone-PWA.zip`
  (CI-Lauf [49147711342](https://github.com/realtechamar/Amky/actions/runs/49147711342)).

### Stufe 2 · Layout v2: Gerüst & Beherrschung (Schritte 5–6, Helios, 13.12.2026)
- **Beherrschung (`src/mastery.ts`, `tests/mastery.test.ts`):** Zentrale Berechnung der vier Stufen (Neu = nie gelernt,
  Lernen = Stabilität < 7 Tage, Sicher = 7–30 Tage, Gemeistert = > 30 Tage), Prozentaufteilung für gestapelte Balken und
  Erkennung schwieriger Karten (`isDifficultCard`).
- **Layout-v2-Rahmen (`index.html`, `src/shell.ts`, `src/styles.css`, `src/main.ts`):**
  - Desktop/Tablet (≥ 760 px): 232-px-Seitenleiste links mit 60-px-Pfau-Logo + 30-px-«Amky», 5 Navigationspunkten
    (Start · Bibliothek · Fortschritt · + Erstellen / Import · Info), unten «Gerät: …» und «Einstellungen».
  - Obere Leiste: zentrierte globale Suche (`src/search.ts`, `src/search-view.ts`, Tastenkürzel `/`, durchsucht Themen,
    Unterthemen, Kapitel, Karten und Material) + dauerhaft sichtbarer Hell/Dunkel-Umschalter.
  - Handy (< 760 px): feste Tab-Leiste unten (Start · Bibliothek · (+) · Fortschritt · Info) + kompakte obere Leiste.
  - Vollbild-Lernmodus (`body.vollbild` mit «✕» oben links) vorbereitet.
- **Tests:** 85/85 Node-Tests (`tests/mastery.test.ts`, `tests/search.test.ts`), `npx tsc --noEmit`, `npm run build` grün.

### Stufe 2 · Layout v2: Startseite (Schritt 7, Helios, 13.12.2026)
- **Startseite (`src/home.ts`, `src/ai-guide.ts`, `src/styles.css`):** Keine Begrüssung, keine Serie.
  - «Was möchtest du lernen?»: Themenkacheln mit Name, Kurzinfo, Etikett, burgunderrotem Abzeichen «X fällig» und
    4-farbigem Beherrschungsbalken (`src/mastery.ts`). Themen mit fälligen Karten stehen automatisch zuerst; 4 sichtbar,
    5. Kachel «Mehr» / «Weniger».
  - «Mit KI lernen»: 2-spaltige Karte wie in `design/layout-v2-entwurf.html` (4 Schritte links, Knöpfe «Prompt kopieren»,
    «Prompt ansehen» und «Importieren» rechts).
- **Tests:** 85/85 Node-Tests, `npx tsc --noEmit`, `npm run build` grün.

### Stufe 2 · Layout v2: Kapitelseite (Schritt 8, Helios, 13.12.2026)
- **Kapitel-, Unterthemen- und Themenseite (`src/topic.ts`, `src/games-view.ts`, `src/styles.css`):**
  - Klickbarer Pfad (`Themen › Thema › Unterthema`), Titel, Herkunfts-Etikett, Kurzinfo («X Karten · Y Quizfragen · Z Audio»)
    und Menü `⋯` (Bearbeiten/Umbenennen, Verschieben, Exportieren, Fortschritt zurücksetzen, Löschen – je mit Bestätigung).
  - 2×4 Modus-Kacheln (**Karteikarten · Quiz · Mix · Audio · Memory · Lückentext · Ranked · Pomodoro**); leere Modi sind
    ausgegraut statt versteckt. Memory und Lückentext starten direkt über die eigene Kachel.
  - Grosse interaktive Karten-Vorschau direkt auf der Seite (Klick oder Leertaste dreht mit 300-ms-3D-Drehung, Pfeile ‹ ›
    und Pfeiltasten blättern, «X / Y», Knopf «Vollbild»).
  - Beherrschung (Neu · Lernen · Sicher · Gemeistert mit Zahl) und Kartenliste (`Begriff | Antwort | ✎`) mit Filter
    «Nur schwierige» (`isDifficultCard`) und Seitenlimit für grosse Themen.
- **Tests:** 85/85 Node-Tests, `npx tsc --noEmit`, `npm run build` grün.

### Stufe 2 · Layout v2: Vollbild-Lern-Bildschirm & B1 «Nochmal in derselben Runde» (Schritt 9, Helios, 13.12.2026)
- **B1 Lernen in der Runde (`src/cards.ts`, `tests/cards.test.ts`):**
  - Nicht gewusste («Nochmal») Karten kommen jetzt nach 3–5 anderen Karten in derselben Runde wieder (statt erst ganz am Ende),
    bis sie gewusst wurden.
  - **FSRS zählt nur die erste Bewertung pro Karte und Tag** (`alreadyReviewedToday`), auch bei mehreren Runden am selben Tag.
  - Optional vier Bewertungsstufen (`Nochmal / Schwer / Gut / Leicht`) in `review(...)` unterstützt, in den Einstellungen
    (`src/preferences.ts`, `src/settings.ts`) umschaltbar (Standard: 2 Stufen `Nochmal (1) · Gut (2)`).
- **Vollbild-Lern-Bildschirm (`src/cards-view.ts`, `src/mix-view.ts`, `src/quiz-view.ts`, `src/ranked-view.ts`, `src/games-view.ts`, `src/audio-view.ts`):**
  - Alle Lernmodi laufen im Vollbild ohne Seitenleiste/Tabs (`✕` oben links beendet).
  - Karteikarten & Mix zeigen oben `X / Y` und Fortschrittsbalken, in der Mitte die klickbare 3D-Karte, «Antwort zeigen»
    (Leertaste), Bewertung `Nochmal (1) · Gut (2)` (oder 4 Stufen) und am Ende «Weiter mit fälligen Karten» / «Fertig».
- **Tests (TDD):** 3 neue B1-Tests in `tests/cards.test.ts` (gesamt 88/88 grün), `npx tsc --noEmit`, `npm run build` grün.

### Stufe 2 · Layout v2: Fortschritt & B3 Tagesziel (Schritt 11, Helios, 13.12.2026)
- **Statistik-Logik (`src/stats.ts`, `tests/stats.test.ts`):** Neue getestete Funktionen `dailyRepetitions` (30-Tage-Reihe
  und 84-Tage-/12-Wochen-Kalender), `reviewForecast` (heute fällig, morgen, diese Woche) und `dailyGoalStatus` (B3).
- **Fortschritt-Ansicht (`src/stats-view.ts`, `src/styles.css`):**
  - 4 Beherrschungszahlen (Neu · Lernen · Sicher · Gemeistert) + gestapelter Gesamt-Beherrschungsbalken.
  - **B3 Tagesziel:** Fortschrittsbalken (`X / Y Karten heute`), konfigurierbar in den Einstellungen (`src/settings.ts`, 5–500 Karten/Tag).
  - Serie, Lernzeit gesamt, Trefferquote Karten & Quiz, Wiederholungsübersicht (heute fällig inkl. geschätzter Zeit, morgen, diese Woche).
  - 12-Wochen-Aktivitätskalender und 30-Tage-Wiederholungs-Balkendiagramm (reines CSS ohne Chart-Bibliothek) sowie Zeitraumtabelle.
- **Tests (TDD):** 3 neue Tests in `tests/stats.test.ts` (gesamt 91/91 grün), `npx tsc --noEmit`, `npm run build` grün.

### Stufe 2 · Layout v2: + Erstellen / Import & Info-Seite (Schritt 12, Helios, 13.12.2026)
- **`+ Erstellen / Import` (`src/main.ts`):** Bündelt Import (`.json`, `.zip`, Audio, Bilder mit «Wohin?»), «Thema erstellen»
  (Editor), Export (A2 inkl. letztem Exportdatum) und «Mit KI lernen» (Prompt).
- **`Info`-Seite (`src/info-view.ts`):** Kompakte Anleitung zu Amky, Lernmethoden/FSRS & Beherrschung, KI-Erstellung,
  Datenordner & Datenschutz, Backups/Export, Tastenkürzeln und aktueller App-Version (`package.json`).
- **Vollständige Browser-Prüfung Layout v2 (`vite preview`, Port 1426):** Alle 11 Prüfpunkte grün mit 0 Konsolenfehlern
  (Ersteinrichtung, Desktop-Seitenleiste, Import, Start mit Beherrschungsbalken & «X fällig», globale Suche `pwd`,
  Kapitelseite inkl. `⋯`-Menü / 2×4 Modi / Karten-Vorschau / Beherrschung / «Nur schwierige», Vollbild-Karteikarten + B1,
  Fortschritt inkl. B3 Tagesziel / 12-Wochen-Kalender / 30-Tage-Balken, Info, Hell/Dunkel, Handy-Ansicht `390×844` mit
  Tabs unten ohne Überlauf). Heatmap-Spaltenbreite direkt nachgebessert.

### Stufe 2 · Layout v2: Bibliothek mit Ordnern & `material/`-Migration (Schritt 10, Helios, 13.12.2026)
- **Abwärtskompatible Erweiterung (`src/material.ts`, `src/library.ts`, `tests/material.test.ts` – freigegeben):**
  - Bestehendes `material/<id>.json` bleibt 100 % lesbar und wird automatisch in die 4 Standardordner einsortiert
    (YouTube-URL → «YouTube-Links», andere URL → «Websites», MP3/WAV → «Audio», Rest → «Dateien»).
  - Optionales Feld `folder?: string` für manuelles Verschieben; `path: []` erlaubt eigenständige Bibliotheks-Einträge.
  - Eigene (auch leere) Bibliotheks-Ordner als eigene Dateien `material/ordner-<id>.json` (`amky-ordner-v1`), Syncthing-sicher.
- **Bibliothek-Ansicht (`src/library-view.ts`, `src/styles.css`):**
  - Kopf mit Knopf «+ Hinzufügen» (Menü: Vom Gerät hochladen, Link hinzufügen, Textinhalt hinzufügen, Neuer Ordner).
  - Ordner-Kacheln (YouTube-Links · Dateien · Audio · Websites + eigene Ordner + «+ Neuer Ordner»), darunter Inhaltsliste
    mit Symbol, Meta-Infos und `⋯`-Menü (Öffnen, Bearbeiten/Umbenennen, Verschieben, Löschen mit Bestätigung).
  - Öffnen: PDF, Foto, Audio und Notiz direkt in der App; Word und Links über das System; offline zeigt Amky bei Links
    den Hinweis «Offline nicht verfügbar».
- **Tests (TDD):** 3 neue Tests in `tests/material.test.ts` (gesamt 94/94 Node-Tests, 16/16 Rust-Tests), `tsc --noEmit`, `npm run build` grün.

### Stufe 2 · Layout v2: Mobil, Tastatur, Barrierefreiheit (C) & Meilenstein v0.3.0 (Schritt 13, Helios, 13.12.2026)
- **Barrierefreiheit & Tastatur (`index.html`, `src/shell.ts`, `src/library-view.ts`, `src/styles.css`):**
  - Sprunglink «Zum Inhalt springen» (`<main id="ansicht" tabindex="-1">`), `Escape` beendet Vollbild-Lernmodus und
    schliesst Menüs mit Fokus-Rückgabe auf den Auslöser, kontrastgeprüfte Hell-/Dunkel-Palette und 0 px horizontaler
    Überlauf bei `390×844`.
- **CI-Testskripte aktualisiert (`scripts/linux-test.py`, `scripts/android-test.py`):** Auf Layout v2 angepasst
  (2×4 Modus-Kacheln, `⋯`-Menü, Vollbild-Karteikarten, Bottom-Tabs).
- **Browser-Prüfung v0.3.0 (`vite preview`, Port 1427):** Bibliothek (4 Standardordner, YouTube-Auto-Sortierung,
  In-App-Notiz-Vorschau, eigener Ordner «Prüfung», Verschieben), Info-Version `0.3.0`, Hell/Dunkel und Handy `390×844`
  ohne Konsolenfehler bestanden.
- **Tests:** 94/94 Node-Tests, 16/16 Rust-Tests, `npx tsc --noEmit`, `npm run build` grün.
- **Release veröffentlicht:** [v0.3.0](https://github.com/realtechamar/Amky/releases/tag/v0.3.0) mit
  `Amky_0.3.0_Windows-Setup.exe`, `Amky_0.3.0_Android.apk`, `Amky_0.3.0_amd64.deb` und `Amky_0.3.0_iPhone-PWA.zip`
  (CI-Lauf [49163888522](https://github.com/realtechamar/Amky/actions/runs/49163888522)).

### Stufe 2 · B2 Warm-up, Aufholmodus & Prüfungsplan (Schritt 14, Helios, 13.12.2026)
- **B2 Warm-up (`src/warmup.ts`, `src/warmup-view.ts`, `tests/warmup.test.ts`):**
  - Max. 3 Min., jederzeit überspringbar und in den Einstellungen (`src/settings.ts`) abschaltbar.
  - Teil 1: bis zu 5 schnelle Abrufkarten vom Vortag (automatisch übersprungen, falls keine vorhanden).
  - Teil 2 (max. 90 s): zufällig eines aus **Stroop (15 Durchgänge)**, **Kopfrechnen (8 Aufgaben)** oder
    **Schulte-Tabelle 5×5 (1 Runde)** – kein 4×4-Sudoku. Warm-up-Antworten fliessen nie in FSRS ein.
- **Aufholmodus (`src/planner.ts`, `src/stats-view.ts`, `src/cards-view.ts`, `tests/planner.test.ts`):**
  - Erkennt Rückstände über dem Tagesziel, priorisiert die ältesten überfälligen Karten zuerst und startet ruhige
    Pakete in Tagesziel-Grösse (`showCardBatch`).
- **Prüfungsplan (`src/planner.ts`, `src/stats-view.ts`):**
  - Prüfungsdatum pro Thema unter «Fortschritt» wählbar (`preferences.examDates`); berechnet verbleibende Tage und
    nötige Karten pro Tag.
- **Tests (TDD):** 4 neue Tests (`tests/warmup.test.ts`, `tests/planner.test.ts`, gesamt 98/98 Node-Tests), `tsc --noEmit`, `npm run build` grün.

### Stufe 2 · Launch-Vorbereitung & Release-Kandidat v1.0.0-rc (Schritt 15, Helios, 13.12.2026)
- **Stabilitäts- & Stresstests (`tests/stress.test.ts`):**
  - Geprüft mit **leeren Daten**, echten **`testdaten/`** und **2000 Karten** (80 Kapitel, 20 Themen, alle 4
    Beherrschungsstufen, `dueCards`, Aufholmodus, Prüfungsplan, globale Suche, Warm-up-Vortag, ZIP-Export/Import-Roundtrip):
    kompletter Durchlauf in **64 ms**, 0 Fehler.
- **Reale Windows-RAM-Messung (Release-Build `amky.exe` v1.0.0-rc.1, 1200 × 760, 7 Prozesse inkl. WebView2, isolierter Temp-Ordner):**

  | Zustand | Privater Arbeitsspeicher (MB) | Zugesichert (MB) |
  |---|---|---|
  | Leer (0 Karten) | **122.5 MB** | 183.6 MB |
  | Testdaten (10 Karten) | **122.9 MB** | 184.0 MB |
  | Stresstest (2000 Karten, 80 Kapitel) | **128.3 MB** | 189.6 MB |

  Ziel `< 150 MB` im Betrieb wird selbst mit 2000 Karten deutlich eingehalten (rund 17 MB sparsamer als v0.1.0 dank
  Code-Splitting für KaTeX und `highlight.js`).
- **Doku für neue Nutzer:** `README.md` (Installation inkl. SmartScreen-Hinweis, Erste Schritte, Datenschutz: alles lokal)
  und `src/info-view.ts` poliert. `lerninhalte/` bleibt leer (eigene Inhalte können manuell ergänzt werden).
- **Tests & CI:** 101/101 Node-Tests, 16/16 Rust-Tests, `npx tsc --noEmit`, `npm run build`, Browser-Prüfung (Warm-up,
  Prüfungsplan, Aufholmodus, Info `1.0.0-rc.1`, 0 Konsolenfehler). Alle vier Linux-Tests (Ubuntu 24.04/26.04 & Xubuntu
  24.04/26.04) grün im Lauf [49167736830](https://github.com/realtechamar/Amky/actions/runs/49167736830); zusätzlich
  UX-Fix für sichtbare Import-Rückmeldungen auf `+ Erstellen / Import` (`79c10e5`, CI-Lauf
  [49169084188](https://github.com/realtechamar/Amky/actions/runs/49169084188): Linux-`.deb`, Android-APK, Ubuntu 24.04/26.04,
  Xubuntu 26.04 sowie Android-Onboarding/Font-Scale/Import/MP3 grün; `scripts/android-test.py`-Kacheltext danach auf
  `"Eins 2 Karten"` angepasst).
- **Pre-Release veröffentlicht:** [v1.0.0-rc](https://github.com/realtechamar/Amky/releases/tag/v1.0.0-rc) mit
  `Amky_1.0.0-rc_Windows-Setup.exe`, `Amky_1.0.0-rc_Android.apk`, `Amky_1.0.0-rc_amd64.deb` und `Amky_1.0.0-rc_iPhone-PWA.zip`.

### Recherche-Auswertung & Lernmethoden-Ausbau (14.12.2026)
Alle vier Dateien in `Recherche/` wurden ausgewertet und gezielt auf passende, schlanke Verbesserungen für Amky gefiltert:
- **Globaler Pomodoro-Fokus-Timer (`src/pomodoro.ts`, `src/pomodoro-view.ts`, `index.html`, `src/shell.ts`):**
  - Jederzeit über den kompakten Knopf «◷ Fokus» in der oberen Leiste erreichbar (zeigt laufenden Countdown live an).
  - Drei Fokus-Profile: **Klassisch (25 / 5)**, **Sprint (15 / 3)** und **Deep Focus (50 / 10)**, Fortschrittsbalken,
    **Phase überspringen**, aktive Pausentipps (Bewegung & 20-20-20-Regel statt Scrollen) und optionaler sanfter
    WebAudio-Signalton (Standard aus).
- **Prüfungsmodus / Klausur-Simulation (`src/exam.ts`, `src/exam-view.ts`, `src/topic.ts`):**
  - Neuer 9. Lernmodus im 3×3-Kachelraster auf jeder Ordner- und Kapitelseite.
  - Kombiniert Quizfragen und Karten-Aufgaben (Multiple Choice oder Active-Recall-Tippen), mit einstellbarem Umfang & Zeitlimit,
    Fragen-Navigator, ohne Zwischen-Hinweise, Gesamt-Urteil («Prüfungsreif» bis «Mehr Übung nötig»), filterbarer
    Detailauswertung und automatischem Vormerken falscher Karten für FSRS (ohne FSRS-Verlauf zu verfälschen).
- **Active-Recall-Schreibmodus & FSRS-Ziel-Behaltensquote (`src/cards.ts`, `src/cards-view.ts`, `src/mix-view.ts`, `src/preferences.ts`, `src/settings.ts`):**
  - Optionales Eintippen der Antwort vor dem Aufdecken mit sofortigem Vergleichs-Feedback (`compareTypedRecall`: exakt / nah / abweichend).
  - Konfigurierbare FSRS-6-Ziel-Behaltensquote in den Einstellungen (`80 %`, `85 %`, `90 % Standard`, `92 %`).
- **Verbessertes kognitives Warm-up (`src/warmup.ts`, `src/warmup-view.ts`, `src/stats-view.ts`):**
  - Optionaler **Gedanken-Parkplatz** (Attention Residue lokal abladen, wird nicht gespeichert), situationsabhängige
    Fokus-Wahl (**Zufällig**, **Logik & Code** → Stroop/Kopfrechnen, **Lesen & Texte** → Schulte 5×5), visueller
    Mittelpunkt-Fixpunkt bei Schulte 5×5 inkl. realistischer Zeit-Einordnung und manueller Start jederzeit unter «Fortschritt».
- **Sokratischer KI-Tutor-Prompt (`src/ai-guide.ts`):**
  - Zweiter kopier- und einsehbarer Prompt neben dem Lerndatei-Prompt: zwingt jede KI zu sokratischen Leitfragen statt
    fertiger Lösungen (vermeidet passives Abschreiben).
- **Technik, Datenschutz, Barrierefreiheit & Lizenzen (`src-tauri/src/storage.rs`, `src/platform.ts`, `src/settings.ts`, `src/info-view.ts`, `src/styles.css`):**
  - Rust `write_atomic` & `write_part` rufen jetzt explizit `File::sync_all()` (`fsync`) vor `rename` auf (echte Stromausfall-Sicherheit).
  - PWA-Speicheranzeige (`navigator.storage.estimate()`, inkl. GB-Formatierung) in den Einstellungen.
  - Kollabierbarer Bereich «Open-Source- & Schriftlizenzen» (Ubuntu Font Licence 1.0, `ts-fsrs`, `Tauri`, `KaTeX`, `highlight.js`, `fflate`) auf der Info-Seite.
  - WCAG 2.2 Focus Not Obscured (`scroll-padding-top` / `scroll-padding-bottom`) und dezenter Offline-Hinweis in der Kopfzeile.
- **Prüfung:** 110/110 Node-Tests (inkl. neuer Tests in `tests/exam.test.ts`, `tests/pomodoro.test.ts`, `tests/cards.test.ts`, `tests/warmup.test.ts`),
  17/17 Rust-Tests (inkl. `write_atomic_flushes_and_leaves_no_temp_file`), `npx tsc --noEmit`, `npm run build` sowie
  vollständige Live-Browser-Prüfung (`vite preview` Port 1429, Hell/Dunkel, Desktop & Mobile `390×844`, 0 Konsolenfehler) bestanden.

### v1.1 · Teil 1: Audio-Fix auf Kapitelseite & Audio-Ansicht (15.12.2026)
- **Kachel «Audio» immer klickbar (`src/topic.ts`):** Nicht mehr ausgegraut, wenn ein Kapitel oder Thema noch kein Audio hat.
- **Gemeinsame Audio-Speicherlogik (`src/audio-store.ts`, `src/editor-view.ts`):** Validierung (`isValidAudioFile`), sicherer Pfad (`newAudioPath`) und atomares Hochladen/Ersetzen inkl. Rollback & Aufräumen alter Dateien (`attachChapterAudio`) ohne doppelte Logik.
- **Audio-Ansicht mit Upload & Drag-&-Drop (`src/audio-view.ts`, `src/styles.css`):**
  - Auf Kapitelebene ohne Audio: leerer Zustand mit direktem Knopf **«Audio hochladen»** (MP3/WAV) und Drag-&-Drop-Fläche.
  - Auf Thema-/Unterthema-Ebene: zuerst Kapitel per Auswahlfeld wählen, dann hochladen; vorhandene Audios lassen sich direkt über **«Audio ersetzen»** aktualisieren.
- **Tests (TDD):** 4 neue Tests in `tests/audio.test.ts` (gesamt 114/114 Node-Tests), `npx tsc --noEmit` und `npm run build` grün.

### v1.1 · Teil 2: Schneller KI-Workflow ohne Schlüssel & Vorlesen (15.12.2026)
- **2a Format-Erweiterung (`src/format.ts`, `src/conflict.ts`, `lerninhalte/ANLEITUNG.md`):**
  - Zwei optionale, rückwärtskompatible Felder in `lernapp-v1`: `script` (Sprechtext, String ≤ 8000 Zeichen) und `typing` (Liste kurzer Zeilen, je ≤ 120 Zeichen). Bestehende Dateien bleiben ohne Änderung gültig.
- **2b Schneller KI-Workflow «Mit KI erstellen» (`src/ai-workflow.ts`, `src/ai-guide.ts`, `src/import.ts`, `src/home.ts`, `src/main.ts`):**
  - 2-Schritt-Ansicht auf Startseite und «Erstellen / Import»: Thema/Lernstoff eingeben → ChatGPT (`?q=` bei kurzem Prompt), Claude oder Gemini öffnen (Prompt automatisch kopiert) → KI-Antwort ins grosse Feld einfügen → Live-JSON-Extraktion (Codeblock oder Fliesstext) & Prüfung über `format.ts` → **«Thema erkannt … → Importieren»** direkt in den normalen «Wohin?»-Import.
  - Optional in **Einstellungen** (`src/preferences.ts`, `src/settings.ts`): **«Eigener KI-Link»** (Custom GPT / Gemini-Gem, `http/https`-geprüft) – kopiert dann nur das Thema und öffnet diesen Link.
  - Kein API-Schlüssel, kein Clipboard-Plugin, keine neue Abhängigkeit (2c).
- **2d Vorlesen & Studio-Audio (`src/audio-view.ts`):**
  - Wo `speechSynthesis` vorhanden ist (Windows, iPhone): **«Vorlesen lassen»** mit Pause/Weiter/Stopp und Tempo (`0.85×` bis `1.5×`). Ohne `speechSynthesis`: Sprechtext direkt lesbar + «Audio hochladen».
  - Überall Knopf **«Studio-Audio erstellen»**: kopiert `script` in die Zwischenablage und öffnet Google AI Studio; heruntergeladene Dateien lassen sich direkt auf die Audio-Ansicht ziehen oder hochladen.
- **2e Neuer Prompt (`design/ki-anleitung.md`):** Keine Rückfragen, genau ein JSON-Codeblock (`cards` ca. 20, `quiz` ca. 10, `typing` 10–15, `script` 3–5 Min.).
- **Tests (TDD):** 7 neue Tests in `tests/format.test.ts` und `tests/ai-workflow.test.ts` (gesamt 121/121 Node-Tests), `npx tsc --noEmit` und `npm run build` grün.

### v1.1 · Teil 3: Lernmethode «Tippen» (wie keybr) (15.12.2026)
- **Tipp-Logik (`src/typing.ts`, `tests/typing.test.ts`):**
  - Quelle: Feld `typing` des Kapitels; fehlt es, werden Zeilen automatisch aus kurzen Karten (`front` und `back` je ≤ 60 Zeichen als `front = back`) gebildet. Gibt es nichts, bleibt die Kachel ausgegraut.
  - Zeichenweise Bewertung (Unicode-sicher), sichtbarer Cursor, Backspace, WPM (5 Zeichen = 1 Wort), Genauigkeit (%) und Fehlerzeilen-Ranking.
- **Vollbild-Ansicht (`src/typing-view.ts`, `src/topic.ts`, `src/styles.css`):**
  - Neue Modus-Kachel **«⌨ Tippen»** direkt neben «Lückentext» auf jeder Ordner- und Kapitelseite.
  - Optionen: Gross-/Kleinschreibung streng ja/nein und Reihenfolge gemischt ja/nein (gespeichert in `src/preferences.ts`).
  - Live-Anzeige von Tempo (WPM), Genauigkeit (%) und Fortschritt (`4 / 15`), fehlerhafte Zeichen rot markiert, Mobile-/iOS-sicheres Eingabefeld (`font-size: 16px`, kein Zoom), Zusammenfassung mit **«Fehlerzeilen wiederholen»**.
- **Eigener Fortschritt (`src/typing-store.ts`, `src/stats-view.ts`, `src/settings.ts`):**
  - Fliesst nie in FSRS ein. Speichert WPM & Genauigkeit pro Tag lokal unter `amky-tippen-v1` (`localStorage`, ohne Änderung an `amky-fortschritt-v1`) und zeigt die Statistik unter «Fortschritt» (inkl. Zurücksetzen über «Alles zurücksetzen»).
- **Tests (TDD):** 5 neue Tests in `tests/typing.test.ts` (gesamt 126/126 Node-Tests, 17/17 Rust-Tests), `npx tsc --noEmit` und `npm run build` grün.

### v1.1 · Abschluss & Pre-Release v1.1.0-rc (15.12.2026)
- **Live-Browser-Prüfung (`vite preview` Port 1430, v1.1.0-rc.1):** Alle 5 Prüfpunkte mit **0 Konsolen- und Seitenfehlern** bestanden:
  1. KI-Antwort mit Markdown-Codeblock & Begleittext eingefügt → sofortige grüne Erkennung (`Netzwerke › DNS Grundlagen`, 2 Karten, 1 Quizfrage, 2 Tippzeilen, Sprechtext) → normaler «Wohin?»-Import.
  2. Kachel «Audio» ohne Audio klickbar → «Vorlesen lassen (Sprechtext)» + «Studio-Audio erstellen» + leerer Upload-Zustand → echte MP3-Datei hochgeladen → spielbare Audio-Karte (`0:02`, `Abspielen`, `Audio ersetzen`, `Herunterladen`) & Unterzeile `1 Audio`.
  3. «⌨ Tippen» neben «__ Lückentext» → Vollbild mit Live-WPM (`54 WPM`), Genauigkeit (`97 %`), Fehler-Markierung (`.tippen-z-wrong`), Backspace, Auto-Weiterschaltung, Zusammenfassung inkl. «Fehlerzeilen wiederholen» & Anzeige unter «Fortschritt».
  4. Einstellungen («Eigener KI-Link»), Info (`1.1.0-rc.1`), Hell/Dunkel und Mobile `390×844` (2×5 Modus-Raster ohne Wortumbruch, 0 px Überlauf).
- **Builds & CI ([Lauf 49521247817](https://github.com/realtechamar/Amky/actions/runs/49521247817)):**
  - Windows-NSIS-Installer (`2.74 MB`) und iPhone-PWA-ZIP (`1.33 MB`) lokal gebaut.
  - Linux-`.deb` (`3.31 MB`), Android-APK (`7.79 MB`) sowie **alle 4 Linux-Tests** (Ubuntu 24.04/26.04, Xubuntu 24.04/26.04) grün.
  - Im Android-Emulator liefen Start, Schriftgrössen-Wechsel + Zurück, JSON-/MP3-Import, Karten und Ebenen-Zurück grün; erst `reach("Audio", exact=False)` traf auf der Themenseite die Kachel `Teil (1 Audio)` statt `♪ Audio` – in `scripts/android-test.py` auf `reach("♪ Audio", exact=False)` präzisiert.
- **Pre-Release veröffentlicht:** [v1.1.0-rc](https://github.com/realtechamar/Amky/releases/tag/v1.1.0-rc) mit allen 4 Dateien (`Amky_1.1.0-rc_Windows-Setup.exe`, `Amky_1.1.0-rc_Android.apk`, `Amky_1.1.0-rc_amd64.deb`, `Amky_1.1.0-rc_iPhone-PWA.zip`).

### Nachtrag · Schritt 16: Sicherheits-Check (15.12.2026)
- **`npm audit`:** lokal ausgeführt (`npm audit` & `npm audit --omit=dev`) → **0 Schwachstellen**.
- **`cargo audit`:** `cargo-audit v0.23.0` lokal gegen `src-tauri/Cargo.lock` (411 Crates) ausgeführt → **0 Sicherheitslücken**, 1 rein informativer `unmaintained`-Hinweis (`RUSTSEC-2026-0543` für `chrono 0.4.46`, transitive Tauri-Abhängigkeit ohne Patch/Sicherheitsrisiko).
- **CI-Workflow (`.github/workflows/security.yml`):** Führt bei jedem Push auf `main`, Pull Request und per `workflow_dispatch` automatisch `npm audit --audit-level=moderate` und `cargo audit --file src-tauri/Cargo.lock --ignore RUSTSEC-2026-0543` (via `taiki-e/install-action@cargo-audit`) aus – grün im [Lauf 49553101001](https://github.com/realtechamar/Amky/actions/runs/49553101001).
- **Git-Verlauf-Prüfung:** Kompletter Verlauf (`git log --all -p`, alle 211 jemals committed Dateien) auf Private Keys, API-Keys, Tokens, `.jks`/`.env`/`.pem`-Dateien und Passwort-Literale gescannt → **0 Funde** (einziger Muster-Treffer ist die harmlose Shell-Variable `PASSWORD="$PASSWORD"` in `.github/workflows/apps.yml`).

### Nachtrag · Schritt 17: Grössenlimits beim Import & Zip-Bomben-Schutz (15.12.2026)
- **Zentrale Limits (`src/limits.ts`):** ZIP-Archiv max. 250 MB / 5000 Dateien / 500 MB entpackt, Audio max. 100 MB, Fotos/PDF/Dokumente max. 50 MB, JSON-Lerndatei max. 5 MB, eingefügte KI-Antwort max. 2 MB.
- **Zip-Bomben-Schutz vor dem Entpacken (`inspectZipSafety`):** Liest Central-Directory-Header (EOCD + Einträge), stoppt zu viele Dateien oder > 500 MB entpackte Grösse, bevor `fflate.unzipSync` Speicher belegt; zusätzlich Laufzeit-Filter und Prüfung der tatsächlich entpackten Bytes in `src/export.ts` und `src/backup.ts`.
- **Überall eingebunden:** `src/import.ts`, `src/export.ts`, `src/backup.ts`, `src/audio-store.ts`, `src/ai-workflow.ts`, `src/material-view.ts`, `src/library-view.ts` – jeweils mit verständlicher deutscher Fehlermeldung statt Absturz.
- **Tests (TDD):** 4 neue Tests in `tests/limits.test.ts` (inkl. ~160-Byte-Zip-Bombe-Attrappe > 500 MB, hochkomprimierten Nullen, zu vielen Dateien und > 2 MB KI-Antwort; gesamt 130/130 Node-Tests), `npx tsc --noEmit` und `npm run build` grün.

### Nachtrag · Schritt 18: Lokales Fehlerprotokoll ohne Senden (15.12.2026)
- **Lokales Protokoll (`src/error-log.ts`, `src/main.ts`):**
  - Fängt unbehandelte Laufzeitfehler (`window.error`, `unhandledrejection`) sowie Lade-/Startfehler lokal in `localStorage` (`amky-fehlerprotokoll-v1`) ab – **kein Netzwerk, keine Telemetrie**.
  - Begrenzt auf höchstens **200 Einträge** (FIFO), anonymisiert Benutzernamen in Windows-, Linux- und macOS-Pfaden (`<BENUTZER>/…`) und kürzt lange Meldungen (keine Lerninhalte).
- **UI in Einstellungen & Info (`src/settings.ts`, `src/info-view.ts`):**
  - Abschnitt «Fehlerprotokoll» mit Datenschutz-Hinweis, Knopf **«Fehler melden»** (kopiert den formatierten Bericht inkl. Version & Plattform in die Zwischenablage, mit Textfeld-Fallback) und **«Protokoll leeren»**.
- **Tests (TDD):** 3 neue Tests in `tests/error-log.test.ts` (Pfad-Anonymisierung, 200er-Limit, Berichtsformat; gesamt 133/133 Node-Tests), `npx tsc --noEmit` und `npm run build` grün.

### Nachtrag · Schritt 19: PWA-Veröffentlichungspaket `pwa-dist/` mit CSP & Offline-Test (15.12.2026)
- **Build-Skript (`scripts/build-pwa.ts`, `npm run build:pwa`):**
  - Prüft zuerst, dass `lerninhalte/` leer ist (keine privaten Dateien öffentlich), baut `dist/` und erzeugt `pwa-dist/` fertig für Cloudflare Pages Direct Upload (in `.gitignore`, bleibt lokal auf Platte bereit).
  - Schreibt `pwa-dist/_headers` mit strenger PWA-CSP (`default-src 'self'`, `script-src 'self'`, `img-src`/`media-src`/`frame-src 'self' blob:`, `frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy` (ohne Kamera/Mikrofon/Standort/Payment/USB), `X-Frame-Options: DENY` und `Cache-Control: no-cache` für `/sw.js`.
- **PWA-Anleitung (`design/pwa-veroeffentlichen.md`):** Einfache Schritt-für-Schritt-Anleitung für Cloudflare Pages Konto, Direct Upload von `pwa-dist/`, Safari → «Zum Home-Bildschirm» und Flugmodus-/Export-Test.
- **Live-CSP- & Offline-Prüfung (Chromium gegen lokalen `_headers`-Server auf Port 1431):**
  - Online-Start mit aktiver Cloudflare-CSP + Fehlerprotokoll-Test («Fehler melden»): **0 CSP-Verstösse**, **0 Konsolenfehler**.
  - Nach komplettem Beenden des Servers: Reload von `http://localhost:1431/` lieferte **HTTP 200 komplett offline aus dem Service-Worker-Cache**, Navigation zu Start/Info/Einstellungen mit **0 CSP-/Konsolenfehlern** bestanden.
- **Tests (TDD):** 2 neue Tests in `tests/pwa-build.test.ts` (gesamt 135/135 Node-Tests).

### Nachtrag · Schritt 20: Android-Handy-Test, finaler CI-Bau & Release `v1.1.0-rc` aktualisiert (15.12.2026)
- **Sicherheits-CI grün ([Lauf 49553101001](https://github.com/realtechamar/Amky/actions/runs/49553101001)):** `npm-audit` (8 s) und `cargo-audit` (10 s) ohne Fehler bestanden.
- **Finaler App-Bau ([Lauf 49552118614](https://github.com/realtechamar/Amky/actions/runs/49552118614)):**
  - `linux` (inkl. 135 Node-Tests + 17 Rust-Tests + `.deb`), `android` (ARM64-APK gebaut & signiert) sowie **alle 4 `linux-test`-Läufe** (Ubuntu 24.04/26.04, Xubuntu 24.04/26.04) **grün**.
  - Im `android-test` liefen Start, Schriftgrössen-Wechsel + Zurück, JSON-/MP3-Import, Karten, Fortschritt und Ebenen-Zurück grün; beim Scrollen zur Kachel `♪ Audio` lag diese noch hinter der festen unteren Tab-Leiste, sodass der Tipp das «Bibliothek»-Tab traf (`scripts/android-test.py` in `reach()` auf `pos[1] < 2000` korrigiert).
- **Lokal fertig gebaut:** `pwa-dist/` (direkt bereit für Cloudflare Pages Direct Upload), `Amky_1.1.0-rc_iPhone-PWA.zip` und `Amky_1.1.0-rc_Windows-Setup.exe`.
- **Pre-Release aktualisiert:** [v1.1.0-rc](https://github.com/realtechamar/Amky/releases/tag/v1.1.0-rc) enthält jetzt alle vier finalen Dateien mit v1.1 + Schritten 16–20 (`Amky_1.1.0-rc_Windows-Setup.exe`, `Amky_1.1.0-rc_Android.apk`, `Amky_1.1.0-rc_amd64.deb`, `Amky_1.1.0-rc_iPhone-PWA.zip`).
- **Anleitungen ergänzt:** Vollständige Schritte für iPhone-PWA (Cloudflare Pages) und Android-APK (Schlüsselwechsel-Warnung) unter **«Nächste Schritte (manuell)»** und in `design/pwa-veroeffentlichen.md`.

### v1.1.0 Vorbereitung · Schritt 1: MIT-Lizenz & README (16.12.2026)
- **Lizenz ergänzt:** `LICENSE` (MIT, Copyright 2026 realtechamar) im Repo-Root sowie `license`-Felder in `package.json` und `src-tauri/Cargo.toml` eingetragen; Ubuntu-Schriftarten bleiben separat unter `src/schrift/LICENCE.txt` (Ubuntu Font Licence 1.0).
- **README aktualisiert (`README.md`):** Direkter Download-Link zu GitHub Releases (`releases/latest`), neue v1.1-Modi & Sicherheitsfunktionen (Prüfungsmodus, Tippen, schneller KI-Workflow, Vorlesen/Studio-Audio, Pomodoro-Timer, Active-Recall, Import-Schutz, lokales Fehlerprotokoll, `npm run build:pwa`) sowie Lizenz-Abschnitt ergänzt.
- **Tests:** 135/135 Node-Tests & 17/17 Rust-Tests grün.

### Launch-Vorbereitung `v1.1.0` (`design/auftrag-launch.md`, 16.12.2026)
- **1. Vollprüfung:** `npm test` **136/136 grün** (483 ms), `npx tsc --noEmit` **0 Fehler**, `cargo test --locked` **17/17 grün** (0.05 s), `npm audit --omit=dev` **0 Schwachstellen**, `cargo audit --file src-tauri/Cargo.lock --ignore RUSTSEC-2026-0543` **0 Schwachstellen** (411 Crates, 1651 Advisories), Sicherheits-CI auf `main` grün ([Lauf 49779242988](https://github.com/realtechamar/Amky/actions/runs/49779242988), 15 s).
- **2. Letzter Sicherheitscheck:** Gesamter Git-Verlauf (86 Commits) und aktueller Stand ohne `.jks`/`.keystore`/`.env`, ohne Passwörter/Tokens/API-Keys/Private-Keys; `lerninhalte/` leer (nur `ANLEITUNG.md`). CSP (`tauri.conf.json` & `pwa-dist/_headers`), `open_url` (nur `http`/`https`), Import-Limits & Fehlerprotokoll gegengeprüft; zusätzlich per TDD Bildpfade mit `..` in `src/text.ts` blockiert (`tests/text.test.ts`) und `.svg`-Material in `src/storage-web.ts` auf Download statt Tab-Öffnen gehärtet.
- **3. Android-Schlüssel-Skript:** `scripts/android-schluessel.ps1` (Passwort zweimal per `Read-Host -AsSecureString`, nie ausgegeben, nie in Projektdatei; `-storetype PKCS12` + `-storepass:env` nach `%USERPROFILE%\Amky-Schluessel\amky.jks`, Gültigkeit 10000 Tage, Alias `amky`; prüft `gh auth status`, installiert fehlendes `keytool` via `winget`, setzt `ANDROID_KEYSTORE` & `ANDROID_KEYSTORE_PASSWORD` exakt ohne CRLF, weist auf Backup hin und startet `release.yml`) + Kurzanleitung `design/android-schluessel.md` (15 Zeilen). Syntaxprüfung (0 Fehler) und `-CheckOnly`-Lauf unter PowerShell 5.1 bestanden.
- **4. Release-Workflow & Version `1.1.0`:** Version auf `1.1.0` in `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock` und `src-tauri/tauri.conf.json` gesetzt. Neuer Workflow `.github/workflows/release.yml` (`workflow_dispatch` & Tag `v*`) baut alle 4 Dateien (`Amky_1.1.0_Windows-Setup.exe`, `Amky_1.1.0_Android.apk`, `Amky_1.1.0_amd64.deb`, `Amky_1.1.0_iPhone-PWA.zip`), bricht bei fehlenden Android-Secrets sofort ohne Testschlüssel-Rückfall ab (auch in `.github/workflows/apps.yml` entfernt), prüft `apksigner verify` (kein Debug-/Testschlüssel) und legt Release `v1.1.0` als **Entwurf (Draft)** mit kurzen deutschen Release-Notes an. **Live-Trockenlauf ohne Secrets ([Lauf 49779268765](https://github.com/realtechamar/Amky/actions/runs/49779268765)):** `pwa` (24 s), `linux` (9m29s) und `windows` (`release-windows`, `release-linux`, `release-pwa` hochgeladen & Cargo-Caches vorgewärmt) **alle grün**, `android` brach wie gewünscht nach **4 s** mit klarer Meldung ab (kein Testschlüssel-Rückfall, `draft-release` übersprungen).
- **5. iPhone-PWA `1.1.0`:** `npm run build:pwa` erzeugt frisches `pwa-dist/` inkl. `_headers` & `sw.js`; `design/pwa-veroeffentlichen.md` aktualisiert. Live-Prüfung in Chromium gegen lokalen `_headers`-Server (Port 1432): Info zeigt **`Installierte Version: 1.1.0`**, nach vollständigem Stoppen des Servers lud Reload mit **HTTP 200 komplett offline** aus dem Service-Worker-Cache (0 CSP-Verstösse, 0 Konsolenfehler).

### Version `1.1.1`: Vorinstallierte Beispielthemen & Linux-AppImage (17.12.2026)
- **3 vorinstallierte Beispielthemen (`lerninhalte/`):**
  - `lerninhalte/codesys-guide.json` (**CODESYS-Guide**, IEC 61131-3 & ST: 16 Karten inkl. zweisprachigem Beispiel-Hinweis auf Karte 1, 8 Quizfragen, 12 Tippzeilen, Sprechtext).
  - `lerninhalte/algebra-regeln.json` (**Algebra-Regeln**, Rechengesetze mit KaTeX-Formeln: 16 Karten inkl. Hinweis, 8 Quizfragen, 10 ASCII-Tippzeilen, Sprechtext; alle Formeln per `katex.renderToString(..., { throwOnError: true })` im Test und mit 41 KaTeX-Elementen / 0 `.katex-error` im Browser verifiziert).
  - `lerninhalte/linux-bash-guide.json` (**Linux-Bash-Guide**, Terminal-Grundbefehle: 16 Karten inkl. Hinweis, 8 Quizfragen, 14 Tippzeilen, Sprechtext; alle Bash-Befehle in realer Ubuntu-WSL-Bash unter `/tmp` gegengeprüft).
  - Jedes Thema trägt auf der ersten Karte den exakten Hinweis *«Dieses Thema ist als Beispiel vorinstalliert. Du kannst es löschen, wenn du willst. / This is preinstalled as an example, you can delete it if you want.»*.
- **PWA-Allowlist & CI-Skripte angepasst:** `scripts/build-pwa.ts` erlaubt explizit die 3 öffentlichen Beispielthemen (`PUBLIC_EXAMPLE_LESSONS`) und blockiert weiterhin jede private Datei in `lerninhalte/`. `scripts/linux-test.py` und `scripts/android-test.py` auf die vorinstallierten Themen angepasst.
- **Linux-AppImage im Release-Workflow & Arch/CachyOS-Doku:**
  - `.github/workflows/release.yml` baut im `linux`-Job jetzt `--bundles deb,appimage` (mit `APPIMAGE_EXTRACT_AND_RUN=1` und `NO_STRIP=true`), liefert zusätzlich `Amky_<Version>_x86_64.AppImage`, prüft automatisch `--appimage-extract` sowie den echten Start unter `dbus-run-session -- xvfb-run` (5 s Stabilitätsprüfung) und hängt alle 5 Dateien an das Draft-Release.
  - `README.md` ergänzt um den Abschnitt **Arch / CachyOS (AppImage)** (`sudo pacman -S webkit2gtk-4.1`, `chmod +x`, starten) sowie den Hinweis auf die 3 löschbaren Beispielthemen.
- **Version `1.1.1` & Prüfung:** Version auf `1.1.1` in `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, `src-tauri/tauri.conf.json` gesetzt (Android-Schlüssel, Secrets sowie `material/`- und `fortschritt/`-Formate unverändert; Bau nicht selbst gestartet, nichts veröffentlicht). **137/137 Node-Tests**, **17/17 Rust-Tests (`--locked`)**, `npx tsc --noEmit`, `npm run build:pwa` sowie Live-Browser-Prüfung (`vite preview` Port 1433: alle 3 Themen mit «Vorinstalliert», Hinweis auf Karte 1, 41 KaTeX-Formeln ohne Fehler, Tippen, Löschen von `CODESYS-Guide` bleibt nach Reload gelöscht, Info zeigt `1.1.1`, 0 Konsolenfehler) bestanden.

### Erster offizieller Release `v1.0.0` vorbereitet (17.12.2026)
- **1. Version `1.0.0` überall:** `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, `src-tauri/tauri.conf.json`, `README.md`, `design/pwa-veroeffentlichen.md`, `design/ki-anleitung.md`, `src/ai-guide.ts`, `tests/error-log.test.ts` und `.github/workflows/release.yml` (Entwurf `v1.0.0` mit 6 `1.0.0`-Dateien). `git grep` bestätigt **0** aktive `1.1.x`-Verweise (nur historische Einträge in `FORTSCHRITT.md` und Archiv-/Auftragsdateien bleiben als Verlauf).
- **2. Arch/CachyOS-Paket (`Amky_1.0.0_x86_64.pkg.tar.zst`):** Neuer Job `arch` in `.github/workflows/release.yml` (`container: archlinux:latest`, `needs: linux`) baut aus der Release-Binary `amky` mit `makepkg` das Arch-Paket (`depends=('webkit2gtk-4.1' 'gtk3')`, `amky.desktop` Startmenü-Eintrag, 4 hicolor-Icons, `LICENSE`), testet direkt im Container `pacman -U --noconfirm` plus `ldd /usr/bin/amky` (keine fehlenden `.so`-Bibliotheken) und hängt alle **6 Dateien** ans Draft-Release. **Fix nach Lauf [50120559324](https://github.com/realtechamar/Amky/actions/runs/50120559324)** (`android`, `pwa`, `linux` inkl. AppImage-Start und `windows` alle grün; nur `arch` meldete fehlende `webkit2gtk-4.1`/`gtk3` bei `makepkg`): installiert jetzt vor `makepkg` als root `pacman -S --noconfirm --needed webkit2gtk-4.1 gtk3`, prüft danach `pacman -U`, alle installierten Dateien und `ldd` pipefail-sicher (die 14 ELF-`NEEDED`-Bibliotheken der gebauten Binary aus Lauf `50120559324` sind komplett über `webkit2gtk-4.1` + `gtk3` + `base` abgedeckt).
- **3. Beispielthemen & Quiz-Toleranz (TDD):**
  - `isExampleFolder` in `src/library.ts` (`beispiel-*`-IDs) zeigt auf Themenkacheln (`src/home.ts`) und Themenseiten (`src/topic.ts`) zusätzlich die kleine Markierung **«Beispiel»** (`.etikett.beispiel` in `src/styles.css`); Hinweiskarte bleibt.
  - Neuer Test in `tests/lessons.test.ts` und Live-Browser-Test bestätigen: Ein gelöschtes Beispielthema taucht beim nächsten Start nicht wieder auf.
  - Nachsichtige Tippantwort-Prüfung in `src/quiz.ts` (`isCommandQuestion` + `isCorrect`, greift auch im Prüfungsmodus): Bei Formeln & Begriffen werden Leerzeichen und Gross-/Kleinschreibung ignoriert (`-x+3` == `-x + 3`, `a^2-b^2` == `a^2 - b^2`, `ton` == `TON`); bei Befehlen (CLI-Flags, Slash-Befehle, Befehlsfragen) zählen Gross-/Kleinschreibung und Worttrennung weiterhin (Mehrfach-Leerzeichen toleriert).
- **4. README & Release-Notes `1.0.0`:** Release-Notes in `.github/workflows/release.yml` frisch für `1.0.0` geschrieben (19 Zeilen, ohne Verweise auf v1.1/rc/frühere Versionen); `README.md` mit direktem Link auf `releases/latest` und gleichem Ablauf für Ubuntu/Xubuntu (`sudo apt install ./Amky_1.0.0_amd64.deb`) und Arch/CachyOS (`sudo pacman -U ./Amky_1.0.0_x86_64.pkg.tar.zst`, AppImage als Alternative).
- **5. Prüfung:** **140/140 Node-Tests**, `npx tsc --noEmit` (0 Fehler), **17/17 Rust-Tests (`--locked`)**, `npm audit --omit=dev` (0), `cargo audit` (0, 411 Crates), `npm run build:pwa` (v1.0.0) sowie Live-Browser-Test (`vite preview` Port 1434: «Beispiel»-Markierung auf allen 3 Kacheln & Themenseite, Quiz akzeptiert `-x+3` als Richtig, Löschen von `CODESYS-Guide` bleibt nach Reload gelöscht, Info zeigt `1.0.0`, 0 Konsolenfehler) bestanden. Android-Schlüssel, Secrets, `material/`/`fortschritt/` und bestehende Releases/Tags blieben unberührt; Bau nicht gestartet, nichts veröffentlicht.

### Vorbereitung für die Veröffentlichung (17.12.2026)
- **Aktuelle Dateien gesäubert:** Alle 18 betroffenen versionierten Dateien (`AGENTS.md`, `FORTSCHRITT.md`, `design/`, `scripts/android-schluessel.ps1`, `.agents/skills/uebergabe/SKILL.md`, `src-tauri/src/storage.rs`, `tests/error-log.test.ts`) von lokalen Benutzernamen, PC-Namen, privaten Pfaden und Vornamen befreit und durch neutrale Platzhalter (`<Benutzer>`, `<PC>`, `<Projektordner>`, `MeinPC-Windows`, `beispiel`) ersetzt; der GitHub-Name `realtechamar` blieb unverändert.
- **Geheimnis- & Verlaufsprüfung:** Kompletter Stand und alle 90 Commits auf Passwörter, Tokens, API-Keys, `.jks`/`.keystore`/`.pem`/`.env` und Base64-Blöcke geprüft (0 echte Geheimnisse; Verlauf unverändert gelassen, kein Force-Push).
- **Öffentliche Dateien geprüft:** `LICENSE` und `README.md` (Installation für Windows, Ubuntu/Xubuntu, Arch/CachyOS, Android und iPhone-PWA; Datenschutz-Hinweis «Alle Daten bleiben lokal»; «Karteikarten» durchgehend durch «Lernkarten» ersetzt).

### Lizenz-Umstellung auf GNU GPL v3 (`GPL-3.0-only`, 17.12.2026)
- **Offizieller Lizenztext & Hinweis:** `LICENSE` durch den offiziellen Text der GNU GPL v3 (`https://www.gnu.org/licenses/gpl-3.0.txt`) ersetzt; neue Datei `NOTICE` und Absatz in `README.md` ergänzt (`Copyright (C) 2026 realtechamar. Dieses Programm ist freie Software unter der GNU GPL v3.`).
- **Metadaten & Pakete umgestellt:** `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json` (`bundle.license: "GPL-3.0-only"`, `bundle.licenseFile: "../LICENSE"`, `bundle.copyright` sowie `bundle.linux.deb.files` für `/usr/share/doc/amky/copyright` und `/usr/share/doc/amky/LICENSE`), `.github/workflows/release.yml` (Arch-PKGBUILD `license=('GPL-3.0-only')` + `NOTICE`, Release-Texte) und `src/info-view.ts`.
- **Abhängigkeits-Lizenzprüfung:** Alle 61 npm-Pakete und 410 Cargo-Crates geprüft (alle mit GPL-3.0 verträglich; Abweichungen von MIT/Apache-2.0/BSD sowie Hinweis zur lokal gebündelten Ubuntu Font Licence 1.0 dokumentiert, keine Abhängigkeiten geändert).

## Läuft gerade

**Bereit für die Veröffentlichung (Repo bleibt bis zur manuellen Umstellung privat):** Alle aktuellen Dateien sind gesäubert, Tests und Sicherheits-Checks grün, alles sauber committed und normal gepusht.

## Als Nächstes

1. Nach Prüfung des Berichts entscheiden, ob der bestehende Git-Verlauf unverändert bleibt.
2. Repo manuell auf GitHub auf **Public** stellen (und Release `v1.0.0` falls noch nicht geschehen nach den Schritten unten abschliessen).

## Entscheidungen

- **A2 ZIP-Export & Medien:** Verknüpfte Bilder werden im Amky-ZIP immer mitgepackt; Audio-Dateien sind per Checkbox optional zuschaltbar (Standard aus, damit Exporte klein bleiben). Anki-CSV nutzt UTF-8 ohne BOM, Semikolon und RFC-4180-Quoting.
- **A2 Export-Datum:** Der Zeitpunkt des letzten Exports wird lokal in `localStorage` (`amky-letzter-export`) gemerkt (Basis für die 7-Tage-Erinnerung in A4).
- **Geräte-Einstellungen (`src/preferences.ts`):** Vier Bewertungsstufen, Tagesziel (B3), Warm-up an/aus (B2) und Prüfungsdaten liegen lokal in `localStorage` (`amky-einstellungen-v1`), damit das Fortschrittsformat `amky-fortschritt-v1` unverändert bleibt.
- **Bibliothek-Ordner (`material/` – freigegeben):** Optionales `folder?: string` und `path: []` in `amky-material-v1` sowie `material/ordner-<id>.json` (`amky-ordner-v1`) für eigene (auch leere) Ordner; Syncthing-sicher und 100 % abwärtskompatibel.
- **Isolierte Umgebungsvariable `AMKY_CONFIG_DIR` (Rust):** Erlaubt isolierte Release-Tests und RAM-Messungen in Temp-Ordnern, ohne `<Benutzerordner>\LernApp` oder `%APPDATA%` anzufassen; im normalen Betrieb wirkungslos.
- **Versionsnummer `1.0.0` (erster offizieller Release):** In `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, `src-tauri/tauri.conf.json`, `README.md`, Anleitungen und Workflow synchron gesetzt; aktive Dateien haben keine `1.1.x`-Verweise mehr (nur der historische Verlauf in `FORTSCHRITT.md` und alte Auftragsdateien bleiben zur Nachvollziehbarkeit erhalten).
- **Tippen-Fortschritt (`amky-tippen-v1` in `localStorage`):** WPM und Genauigkeit pro Tag werden lokal gespeichert, damit `amky-fortschritt-v1` (Syncthing-Format) unverändert bleibt.
- **`AGENTS.md` vs. `lerninhalte/ANLEITUNG.md`:** `AGENTS.md` bleibt kompakt (8 Grundregeln); die vollständige Doku für `lernapp-v1` inkl. optionalem `script` und `typing` steht in `lerninhalte/ANLEITUNG.md` und `design/ki-anleitung.md`.
- **Schritt 16 `cargo audit` (`RUSTSEC-2026-0543`):** Einziger Hinweis ist eine rein informative `unmaintained`-Warnung für die transitive Tauri-Abhängigkeit `chrono 0.4.46` (keine Sicherheitslücke, kein Upstream-Update). In `.github/workflows/security.yml` explizit über `--ignore RUSTSEC-2026-0543` dokumentiert; alle echten Schwachstellen lassen die CI sofort fehlschlagen.
- **Schritt 17 Zip-Bomben-Schutz (`src/limits.ts`):** Prüft die Central-Directory-Header (Anzahl Dateien ≤ 5000, unkomprimierte Summe ≤ 500 MB) schon vor `fflate.unzipSync` und prüft beim Entpacken zusätzlich die real entpackten Bytes (schützt auch gegen manipulierte Header).
- **Schritt 18 Fehlerprotokoll (`amky-fehlerprotokoll-v1` in `localStorage`):** Bewusst lokal im Browser-/WebView-Speicher statt im Datenordner `LernApp`, damit weder `amky-fortschritt-v1` geändert noch Geräte-Logs über Syncthing vermischt werden.
- **Schritt 19 `pwa-dist/` in `.gitignore`:** Bleibt nach `npm run build:pwa` lokal im Projektordner für den Cloudflare-Direct-Upload liegen und wird zusätzlich als `Amky_1.0.0_iPhone-PWA.zip` ans Release gehängt, müllt aber das Git-Repo nicht mit Build-Artefakten zu. `_headers` wird bewusst nach dem Service-Worker-Build geschrieben, damit `sw.js` nie versucht, `_headers` (eine reine Cloudflare-Steuerdatei) zu cachen.
- **Launch-Sicherheit (`release.yml`, `apps.yml`, `android-schluessel.ps1`):** Kein Testschlüssel-Rückfall mehr (fehlende Secrets brechen den Android-Bau sofort ab); `release.yml` legt ausschliesslich ein Draft-Release an und überschreibt keine bereits veröffentlichte Version (verhindert Schleife beim Klicken auf «Publish»). `android-schluessel.ps1` nutzt `PKCS12`, `-storepass:env` und exaktes UTF-8-Stdin ohne CRLF für `gh secret set`. Zusätzliche Härtung in `src/text.ts` (`..` in Bildpfaden abgelehnt) und `src/storage-web.ts` (`.svg`-Material als Download).
- **Arch-Paket, «Beispiel»-Markierung & Quiz-Toleranz (`1.0.0`):**
  - Arch-Paket (`Amky_1.0.0_x86_64.pkg.tar.zst`) wird im `archlinux:latest`-Container über nicht-root `builder` mit `makepkg` (`options=('!strip' '!debug')`, `depends=('webkit2gtk-4.1' 'gtk3')`) aus der Ubuntu-22.04-Release-Binary (älteste glibc → läuft auf neuerer Arch-glibc) gebaut und direkt per `pacman -U` + `ldd` geprüft.
  - Die Markierung **«Beispiel»** erkennt die mitgelieferten Beispielthemen an ihren `beispiel-*`-IDs (ohne Formatänderung); spätere eigene vorinstallierte Themen in `lerninhalte/` erhalten nur «Vorinstalliert».
  - `isCommandQuestion` (`src/quiz.ts`) prüft Befehle (Slash-Befehle `/...`, CLI-Flags ab 2-stelligem Befehlsnamen wie `ls -a` / `chmod +x`, oder Befehlsfragen ohne `=`/`^`) weiterhin gross-/kleinschreibungsstreng mit Worttrennung; bei Formeln und Begriffen werden Leerzeichen und Gross-/Kleinschreibung ignoriert (z. B. `-x+3` == `-x + 3`).

## Nächste Schritte (manuell)

### Anleitung für den offiziellen Release `v1.0.0` (7 Schritte)
1. **Release-Bau starten:**
   ```powershell
   gh workflow run release.yml --repo realtechamar/Amky
   ```
   *(Android-Secrets bleiben wie eingerichtet; falls doch einmal nötig: `.\scripts\android-schluessel.ps1`.)*
2. **Warten, bis der Bau fertig ist:** Fortschritt unter [GitHub Actions – Release bauen](https://github.com/realtechamar/Amky/actions/workflows/release.yml) beobachten (prüft automatisch Android-Signatur, AppImage-Start und `pacman -U` + `ldd` im Arch-Container).
3. **Entwurf `v1.0.0` prüfen (6 Dateien):** Unter [GitHub Releases](https://github.com/realtechamar/Amky/releases) den Entwurf **«Amky 1.0.0»** öffnen und kontrollieren, dass alle **6 Dateien** vorhanden sind:
   - `Amky_1.0.0_Windows-Setup.exe`
   - `Amky_1.0.0_Android.apk`
   - `Amky_1.0.0_amd64.deb`
   - `Amky_1.0.0_x86_64.pkg.tar.zst`
   - `Amky_1.0.0_x86_64.AppImage`
   - `Amky_1.0.0_iPhone-PWA.zip`
4. **`.deb` kurz testen:** `sudo apt install ./Amky_1.0.0_amd64.deb` auf Ubuntu/Xubuntu (und nach Wunsch `sudo pacman -U ./Amky_1.0.0_x86_64.pkg.tar.zst` auf Arch/CachyOS bzw. Windows-Setup/APK) – prüfen: Version `1.0.0` unter Info, die 3 «Beispiel»-Themen, Quiz-Tippantwort (`-x+3`), Löschen bleibt nach Neustart weg.
5. **Release `v1.0.0` veröffentlichen:** Im Entwurf `v1.0.0` auf **«Edit»** → Haken **«Set as the latest release»** setzen → **«Publish release»** klicken.
6. **Alte Releases und Tags löschen:** Danach auf GitHub unter **Releases** und **Tags** alle alten Stände entfernen (`v1.1.1`- und `v1.1.0`-Entwurf, `v1.1.0-rc`, `v1.0.0-rc` sowie alle `v0.x`).
7. **iPhone-PWA aktualisieren (optional):** `Amky_1.0.0_iPhone-PWA.zip` entpacken (oder lokalen Ordner `pwa-dist/` nehmen) und nach [design/pwa-veroeffentlichen.md](design/pwa-veroeffentlichen.md) bei Cloudflare Pages hochladen.

### Datenschutz-Status der aktuellen Dateien
- **Aktuelle Dateien sind sauber:** Keine Geheimnisse, keine Adressen, Telefonnummern oder privaten E-Mails, keine echten Lerndaten und keine lokalen Benutzer- oder PC-Namen mehr in den versionierten Dateien (`lerninhalte/` enthält nur `ANLEITUNG.md` und die 3 selbst geschriebenen, öffentlichen Beispielthemen; alle Commits nutzen nur `users.noreply.github.com`).

## Zu prüfen

Entscheidungen, die Redman ohne Rückfrage getroffen hat:

- **Doppelte `id`s:** Ein Import wird abgelehnt, wenn eine `id` schon in einem anderen Kapitel vorkommt.
  Von Hand abgelegte Dateien mit doppelter `id` werden nicht geladen, sondern auf der Startseite gemeldet.
  Folge: Wer ein Kapitel verschoben hat und die Lerndatei neu importiert, bekommt diese Meldung.
- **Ordnernamen** kommen aus der JSON-Datei, nicht aus den Ordnern auf der Festplatte.
- **Sortierung** alphabetisch, Zahlen natürlich (Kapitel 2 vor Kapitel 10).
- **Fortschrittsdatei:** Eigenes Format `amky-fortschritt-v1` mit dem FSRS-Zustand pro Karte und Richtung.
  Haben zwei Geräte dieselbe Karte bewertet, gilt die letzte Bewertung.
- **Gerätename schon vergeben:** Gibt es für einen Namen schon eine Fortschrittsdatei, fragt die App, ob sie
  zu diesem Gerät gehört. Erkannt wird das nur, wenn die Datei schon synchronisiert ist.
- **Gerät umbenennen:** Die alte Fortschrittsdatei bleibt liegen und zählt weiter mit. Das gilt auch für
  Dateien von früher, die nur nach dem Computer heissen (z. B. `<PC>.json`).
- **Beschädigte eigene Fortschrittsdatei:** Lernkarten starten dann nicht, damit nichts überschrieben wird.
- **Richtungen** haben getrennte Wiederholungspläne. Vor jeder Runde wählt man, welche Seite zuerst kommt.
- **FSRS-6 in ganzen Tagen**, ohne Lernschritte im Minutenbereich. ts-fsrs 6 bietet auch FSRS-7, das aber
  in Minuten und Stunden plant. Fällig ist eine Karte ab Mitternacht des geplanten Tages.
- **Nicht gewusste Karten** kommen am Ende der Runde erneut, bis sie gewusst sind.
  Für FSRS zählt nur die erste Bewertung pro Runde.
- **„Alle lernen“** gibt es zusätzlich zu „Fällige lernen“. Auch diese Bewertungen zählen für FSRS.
- **Neue Karten** sind nicht begrenzt: Alle neuen Karten gelten sofort als fällig.
- **Bilder** gehen als `![Text](bilder/x.png)` oder als blosser Pfad `bilder/x.png` ohne Leerzeichen.
- **Quizlänge 10 oder 20** nimmt immer die ersten Fragen, weil die Reihenfolge nicht gemischt wird.
  Spätere Fragen kommen also nur mit „Alle“ dran. Alternative: beim nächsten Quiz dort weitermachen.
  Längen, für die es zu wenig Fragen gibt, sind ausgegraut.
- **Leere Antworten** werden nicht angenommen, damit ein doppeltes Enter keine Frage überspringt.
  Dafür gibt es „Weiss ich nicht“ (zählt als falsch).
- **Auswahlfragen** zeigen immer Kästchen und den Hinweis, dass mehrere Antworten richtig sein können.
  Teilweise richtig zählt als falsch.
- **Statistik pro Tag:** Gespeichert werden Summen pro Tag, Lernmethode und Gerät (`days` in der
  Fortschrittsdatei), keine einzelnen Runden. Eine Auswertung pro Thema ist damit nicht möglich.
- **Punkte** gibt es nur im Quiz, jedes Mal neu, auch beim Wiederholen. Karten haben eine eigene Trefferquote
  (nur die erste Bewertung pro Runde).
- **Lernzeit:** Pro Karte oder Frage zählen höchstens 2 Minuten, damit Pausen nicht mitzählen.
- **Abgebrochenes Quiz** zählt nicht, weder Punkte noch Lernzeit. Bei Karten zählt jede Bewertung sofort.
- **Serie:** Tage in Folge mit mindestens einer Bewertung oder einem fertigen Quiz, über alle Geräte.
  Sie reisst erst, wenn ein ganzer Tag ohne Lernen vorbei ist.
- **Ungültiger Audio-Pfad:** Die ganze Lerndatei wird abgelehnt, wie bei anderen Fehlern.
- **Audio startet nicht von selbst.** Danach läuft automatisch das nächste Kapitel mit Audio.
- **Audio im Speicher:** Die laufende MP3-Datei liegt ganz im RAM, immer nur eine. Das geht auf allen Systemen
  gleich, braucht aber während der Wiedergabe so viel RAM, wie die Datei gross ist.
- **Anhören zählt als Lernzeit** und für die Serie.
- **Rückseite der Karte** zeigt die Frage klein über der Antwort, damit man sich bewerten kann.
- **Richtig und „gewusst“** bleiben grün, Fehler und „nicht gewusst“ hellrot. Die Vorlage nennt
  dafür keine Farben. Im hellen Modus sind sie dunkler als früher, damit man sie auf den roten Kacheln gut liest.
- **Hell/Dunkel:** Wer einmal gewählt hat, folgt dem System nicht mehr. Die Wahl gilt pro Gerät. Der Umschalter
  steht nur auf der Startseite, weil die Vorlage auf Unterseiten dort „Zurück“ zeigt.
- **Etikett „Selbst erstellt“:** Am Datenformat ist nichts geändert. Die App erkennt eigene Inhalte an `id`s, die mit
  `eigen-` beginnen. Enthält ein Thema auch Importiertes, steht „Importiert“.
- **Themen** sind alphabetisch sortiert, sichtbar sind die ersten vier.
- **Statistik auf der Startseite:** Nur „Punkte heute“ gilt für heute. Trefferquote (Quiz) und Lernzeit zählen gesamt.
- **Pomodoro:** Der Timer startet auch von selbst, wenn man dort Lernkarten oder Quiz wählt. Er läuft auf allen
  Seiten als Leiste weiter, bis man ihn beendet. Phasen wechseln automatisch, der Hinweis ist nur Text ohne Ton.
  Nach der langen Pause stoppt der Timer. Wird die App geschlossen, ist er weg.
- **Pausen sperren nichts:** Man kann während einer Pomodoro-Pause weiterlernen.
- **Thema erstellen:** Der Entwurf bleibt erhalten, bis man speichert oder die App schliesst. Ein vorhandenes
  Kapitel wird nie überschrieben.
- **„Beenden“ und „Abbrechen“** in Karten und Quiz sind weg, dafür gibt es „Zurück“ oben rechts.
- **Fenster** startet mit 1200 × 760 statt 800 × 600, passend zur Vorlage.
- **Leertaste bei Audio** (Play/Pause) steht nicht in AGENTS.md und ist dazugekommen.
- **Leertaste auf einem Knopf** löst diesen Knopf aus, wie in jedem Programm.

- **Thema zurücksetzen** setzt nur die Lernkarten auf neu. Punkte, Lernzeit und Serie sind nicht pro Thema gespeichert,
  sie leert nur „Alles zurücksetzen“. Beides gilt auf allen Geräten.
- **Alles zurücksetzen und andere Geräte:** Die Uhren der Geräte müssen ungefähr stimmen. Wurde auf einem anderen Gerät
  am selben Tag gelernt, zählt dessen Tag nicht mehr, weil Tage ohne Uhrzeit gespeichert sind.
- **Geräte mit einer älteren Amky-Version** kennen das Zurücksetzen nicht. Darum überall dieselbe Version nutzen.

- **„In Safari öffnen“ gibt es nicht**, obwohl es in AGENTS.md steht. Home-Bildschirm-Apps haben auf dem iPhone einen
  eigenen Speicher, in Safari wäre das Audio nicht vorhanden. Stattdessen gibt „Herunterladen“ die MP3 über „Teilen“
  weiter, z. B. an Dateien oder VLC, dort läuft sie auch bei gesperrtem Bildschirm.
- **Im Safari-Tab** zeigt Amky auf dem iPhone einen Hinweis, es auf den Home-Bildschirm zu legen.
- **iPhone und Syncthing:** Die PWA hat keinen Ordner, den Syncthing abgleichen könnte. Der Fortschritt auf dem iPhone
  bleibt vorerst dort. Vorschlag für später: Fortschritt als Datei teilen und importieren.
- **Audios und Bilder importieren:** Zugeordnet wird über den Dateinamen. Passt er zu mehreren Kapiteln, lehnt die App
  ab. Eine vorhandene Datei wird ersetzt.
- **Updates der PWA** gelten beim übernächsten Öffnen, damit sich alte und neue Dateien nie mischen.
- **Mitgelieferte Inhalte korrigieren:** Die `id`s bleiben gleich, sonst geht der Fortschritt verloren. Kapitel nicht
  umbenennen.
- **Mitgelieferte Inhalte auf mehreren Geräten:** Wer ein Kapitel löscht und danach Amky auf einem neuen Gerät startet, bekommt sie
  wieder, weil sich jedes Gerät nur merkt, was es selbst kopiert hat.
- **Etikett „Vorinstalliert“** erkennt die App an den `id`s der mitgelieferten Dateien. Selbst ergänzte
  Karten ändern daran nichts, anderes Importiertes im selben Thema schon.
- **`lerninhalte/` wird streng geprüft:** Eine fehlerhafte Lerndatei oder eine MP3 ohne Lerndatei bricht den Bau ab. Ein
  Audio, das in der Lerndatei steht, aber fehlt, ist nur eine Warnung. Ohne `audio` gilt die MP3 mit demselben Namen.

- **Keine Ebene wird übersprungen,** auch wenn es nur ein Unterthema oder Kapitel gibt. Vorher war das anders.
- **Ordnerseite:** oben die Unterordner, darunter „Hier lernen“. Der Titel ist der Name des Ordners statt „Wie willst du
  lernen?“ aus der Vorlage.
- **Verschieben** geht für Kapitel und Unterthemen, auch für importierte und vorinstallierte. Themen liegen in keinem
  Ordner, darum fehlt der Knopf dort. Leere Ordner verschwinden. Ein vorhandenes Kapitel wird nie überschrieben.
- **„Wohin?“** ist eine Seite wie die anderen, kein schwebendes Fenster. Bei mehreren Lerndateien stehen alle auf einer
  Seite. Reine MP3- und Bildimporte fragen nicht, ihr Platz steht in der Lerndatei.
- **Umbenennen** auf einen Namen, den es im selben Ordner schon gibt, lehnt die App ab. Zusammenlegen geht über
  „Verschieben“. Klappt ein Schritt nicht, kommt alles an den alten Platz zurück.
- **Löschen** entfernt auch Audios und Bilder, die kein anderes Kapitel braucht. Der Lernstand der Karten bleibt in der
  Fortschrittsdatei: Wer die Datei wieder importiert, macht dort weiter.
- **„Bearbeiten“** heisst bei Themen und Unterthemen: umbenennen. Beim Kapitel öffnet es den Editor, dort stehen auch
  Name und Ordner. Einzeln Gelöschtes verschwindet erst mit „Speichern“.
- **Ungespeicherte Änderungen** bleiben, bis man die App schliesst. Beim nächsten „Bearbeiten“ sind sie wieder da und
  lassen sich verwerfen.
- **Ersetztes Audio** bekommt einen neuen Dateinamen. So bleibt das alte erhalten, wenn es ein anderes Kapitel braucht,
  und eine neue App-Version überschreibt deines nicht.
- **Erneuter Import** fragt jetzt immer nach, wenn sich gespeicherte Karten, Fragen oder Audios ändern würden. Vorher
  wurden sie still ersetzt. Nur reine Ergänzungen kommen ohne Frage dazu.
- **Neuer Ordner „bash“,** wenn es „Bash“ schon gibt: Es gilt der bestehende, weil Windows beide gleich behandelt.
- **Xubuntu** meldet sich selbst als „Ubuntu“. Die App erkennt es an der Arbeitsumgebung XFCE. Ein Ubuntu mit
  nachinstalliertem XFCE heisst darum auch „Xubuntu“.
- **Linux nur als `.deb`,** kein AppImage.
- **Android-Daten** liegen im Ordner der App, weil Android den Zugriff ausserhalb sperrt. Beim Deinstallieren sind sie
  weg, und Syncthing kommt nicht ohne Weiteres daran. Das klären wir beim Einrichten von Syncthing.
- **Google AI Studio auf Android:** Die App zeigt die Adresse nur als Text.
- **Neue direkte Abhängigkeit `tauri-plugin-fs`,** nur für Android (Speichern über die Dateiauswahl). Sie war über das
  Dialog-Plugin schon dabei.
- **GitHub Actions:** Ein voller Lauf braucht rund 15 bis 20 Minuten pro System vom Freikontingent des privaten Repos.
  Darum startet er nur von Hand.
- **Ranked-Bestwerte & vorgemerkte Karten in `localStorage` (`amky-ranked-v1`):** Damit das Fortschrittsformat
  `amky-fortschritt-v1` unverändert bleibt (keine Syncthing-Konflikte, kompatibel mit älteren Versionen). Sie gelten
  damit lokal pro Gerät.
- **Ranked-Ränge nach Prozent des Runden-Maximums** (Bronze ≥ 25 %, Silber ≥ 50 %, Gold ≥ 75 %, Diamant ≥ 90 %):
  Funktioniert gleichermassen für kleine Kapitel wie für grosse Themen.
- **Ranked mit Lernkarten:** Ab 2 verschiedenen Rückseiten entstehen schnelle Auswahlfragen (bis 4 Optionen, Tasten `1`–`4`);
  bei nur einer Karte gibt es Aufdecken unter Zeitdruck. Quizfragen sind im Ranked-Modus ebenfalls wählbar.
- **Vorgemerkte Karten** bleiben im normalen Lernen unter «Fällige lernen» ganz vorne, bis sie dort als «Gewusst» bewertet
  oder zurückgesetzt werden.
- **Lückentext-Bewertung:** Code-Lücken prüfen Gross-/Kleinschreibung exakt, normale Textwörter ignorieren sie.
- **Minispiele & Ranked** fliessen nicht in FSRS und nicht in die Quiz-Punkte der Tagesstatistik ein.
- **Material-Speicherung (`amky-material-v1`):** Eine eigene JSON-Datei pro Eintrag unter `material/<id>.json`, kopierte
  Dateien mit eindeutigem Namen unter `material/dateien/`. Dadurch schreibt kein Gerät dieselbe Datei (Syncthing-sicher).
- **Material-Sicherheit:** Links erlauben ausschliesslich `http://` und `https://`; ausführbare Programme und Skripte
  (`.exe`, `.bat`, `.ps1`, `.sh`, `.msi`, `.js`, `.html` usw.) werden sowohl im Frontend als auch in Rust blockiert.
- **Unterthemen-Suchfeld:** Erscheint auf Themen- und Unterthemen-Seiten automatisch ab 3 Einträgen (also genau dann, wenn
  auch die 3. Kachel «Mehr» sichtbar wird).
- **Abgebrochene «Nicht gewusst»-Karten:** Werden lokal vorgemerkt (wie falsche Ranked-Karten), damit sie nach vorzeitigem
  Verlassen einer Runde weiter unter «Fällige lernen» stehen, bis sie einmal gewusst wurden. FSRS selbst bleibt unverändert.
- **Code-Splitting:** `highlight.js` und `katex` werden erst nachgeladen, wenn eine Karte tatsächlich einen Codeblock oder
  eine Formel enthält. Der PWA-Service-Worker nimmt die erzeugten Chunks automatisch mit in den Offline-Cache auf.
- **ZIP-Modul `fflate` (JS) und minimales Standard-ZIP in Rust:** `fflate` wurde wie in `design/stufe-2.md` freigegeben
  für Web/PWA-Backups und A2-Export/Import installiert (`package.json`). In Rust schreibt und prüft `src-tauri/src/backup.rs`
  Standard-ZIPs (Methode 0 Store + IEEE CRC-32 + UTF-8-Flag) ohne neue Cargo-Crates.
- **Backup-Kollision in derselben Minute:** Wird innerhalb derselben Minute ein zweites Backup ausgelöst (z. B. manuell
  oder als Sicherheits-Backup vor «Wiederherstellen»), hängt Amky Sekunden an (`amky-JJJJ-MM-TT-HHMM-SS.zip`), damit
  nichts überschrieben wird. Das Muster bleibt streng auf `amky-JJJJ-MM-TT-HHMM(-SS)?.zip` begrenzt.
- **Automatisches Tages-Backup erst mit Inhalt:** Auf einer völlig leeren Neuinstallation ohne Kapitel wird beim Start
  noch kein leeres Backup angelegt.

## Offene Punkte

- Der Installer ist nicht signiert. Windows SmartScreen warnt darum vermutlich beim Öffnen.
- Beim Deinstallieren gibt es das Kästchen „Lösche die Anwendungsdaten“. Es löscht nur die Einstellungen der App
  (Gerätename, Pfad zum Datenordner, Hell/Dunkel), nicht den Ordner `LernApp`.
- Fehlt eine MP3-Datei, meldet das erst die Audio-Ansicht.
- WAV ist nicht komprimiert: 5 Minuten brauchen rund 15 MB, auch im RAM beim Abspielen.
- Der Speichern-Dialog für Audios ist am Computer nur unter Windows getestet.
- Pomodoro und „Thema erstellen“ sind unter Linux und Android nicht eigens getestet, nur in Windows und im Browser.
- **RAM** im Release-Build unter Windows, 12.12.2026, privater Arbeitsspeicher aller Prozesse der App
  (nicht „zugesicherter“ Speicher, der liegt rund 60 MB höher):

  | Zustand | MB |
  |---|---|
  | Start, vor dem neuen Design (Fenster 800 × 600) | 134 |
  | Start, neues Design (Fenster 800 × 600) | 132 |
  | Start, neues Design (Fenster 1200 × 760) | 140 |
  | nach drei Runden Karten und Quiz | 189 |
  | während Audio läuft (Testdatei nur 0.2 MB) | 242 |
  | danach 60 s Ruhe | 197 |

  Startwerte: Median aus drei Messungen, der Rest je eine Messung mit offenem Debug-Port. Das Ziel von 150 MB
  wird nach dem Start erreicht, bei Benutzung nicht. Den grössten Teil braucht der Grafikprozess von WebView2
  (80 bis 141 MB). Ohne Grafikbeschleunigung wären es 81 bis 104 MB, dafür mehr CPU.
  **Entscheid: Die Grafikbeschleunigung bleibt an.**
- **Audio streamen (später):** Heute liegt die ganze MP3-Datei im RAM. Vorschlag: das Asset-Protokoll von Tauri
  (`protocol-asset`), freigegeben nur für `audio/` im Datenordner, dann lädt der Player Stücke von höchstens 1 MB.
  Lohnt sich bei langen Audios. Unter Linux braucht es das GStreamer-Modul, das Tauri ab 2.13.0 beim Bauen lädt.

## Prüfen

```sh
npm test                        # Logik ohne Oberfläche
cd src-tauri && cargo test      # Speichern und Dateinamen
npm run tauri dev               # App starten
```

Die Oberfläche auch gebaut prüfen (`npm run build`, dann `npx vite preview`): Vite übersetzt beim Bauen das CSS,
dadurch können Fehler entstehen, die im Entwicklungsmodus fehlen.
