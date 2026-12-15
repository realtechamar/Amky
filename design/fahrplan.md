
## Nachtrag 15.12.2026: Launch-Sicherheit und Handy-Test (Helios, ohne Rückfragen, nach `design/auftrag-v1.1.md`)
Ziel: Amar kann Amky auf Android und iPhone testen und gefahrlos veröffentlichen.

| # | Schritt | Ergebnis |
|---|---|---|
| 16 | **Sicherheits-Check:** `cargo audit` lokal ausführen und in die CI (`.github/workflows`) aufnehmen; Funde beheben oder in FORTSCHRITT.md begründen. `npm audit` ebenfalls in die CI. Git-Verlauf auf Passwörter/Schlüssel prüfen (z. B. `git log -p` mit Suchmuster), Ergebnis eintragen. | CI grün, Bericht in FORTSCHRITT.md |
| 17 | **Grössenlimits beim Import:** ZIP (max. Anzahl Dateien, max. entpackte Gesamtgrösse gegen Zip-Bomben, z. B. 500 MB / 5000 Dateien), Audio (z. B. 100 MB), Fotos/PDF (z. B. 50 MB), JSON-Lerndatei (z. B. 5 MB), eingefügte KI-Antwort (z. B. 2 MB). Verständliche Fehlermeldung statt Absturz. Tests mit Zip-Bombe-Attrappe (klein erzeugt) und zu grossen Dateien. | Tests grün |
| 18 | **Fehlerprotokoll ohne Senden:** App schreibt Fehler in ein lokales Protokoll (max. 200 Einträge, ohne Lerninhalte, ohne Pfade mit Benutzernamen). Einstellungen/Info: Knopf **«Fehler melden»** kopiert das Protokoll in die Zwischenablage. Kein Netzwerk, keine Telemetrie. | Test + Info-Text |
| 19 | **PWA-Veröffentlichungspaket:** Build-Skript erzeugt einen Ordner `pwa-dist/` fertig zum Hochladen auf Cloudflare Pages, mit `_headers` (CSP passend zur PWA, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy` ohne Kamera/Mikrofon/Standort, `frame-ancestors 'none'`) und korrektem Service Worker. **Prüfen, dass die PWA mit der CSP läuft** (Chromium, Konsole ohne CSP-Fehler, offline nach dem ersten Laden). `lerninhalte/` bleibt leer, damit nichts Privates öffentlich wird. Kurzanleitung `design/pwa-veroeffentlichen.md` in einfachen Schritten für Amar (Cloudflare-Konto, Ordner hochladen, Adresse in Safari öffnen, «Zum Home-Bildschirm»). | `pwa-dist/`, Anleitung |
| 20 | **Android für den Handy-Test:** Release enthält die signierte APK. In der Anleitung steht, wie Amar sie aufs Handy bekommt (Repo ist privat: Download über GitHub-Login im Handy-Browser oder per Kabel/Dateiübertragung). Hinweis auf den Schlüsselwechsel: erst exportieren, dann alte App deinstallieren. | Anleitung in FORTSCHRITT.md «Für Amar» |

Reihenfolge: 16 → 17 → 18 → 19 → 20, danach Release **v1.1.0-rc** (falls nicht schon durch den v1.1-Auftrag erledigt).

### Für Amar (blockiert den iPhone-Test, Helios trägt es in FORTSCHRITT.md «Für Amar» ein)
1. **Kostenloses Cloudflare-Konto** anlegen (Pages). GitHub Pages geht beim privaten Repo nur mit Bezahl-Abo.
2. Ordner `pwa-dist/` hochladen (Direct Upload), Adresse wie `amky.pages.dev` notieren.
3. Adresse in Safari auf dem iPhone öffnen → Teilen → «Zum Home-Bildschirm».
4. Danach Offline-Test im Flugmodus und Export/Import testen.
