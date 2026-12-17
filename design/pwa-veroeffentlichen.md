# Amky als Web-App (PWA) veröffentlichen (iPhone & Browser)

Mit diesem Weg öffnest du Amky auf dem **iPhone** (und jedem anderen Browser) ohne App Store und ohne Abo. Alle deine eigenen Lerninhalte bleiben lokal auf deinem Gerät – öffentlich liegen nur die App-Oberfläche und die drei selbst geschriebenen Beispielthemen.

## 1. Kostenloses Cloudflare-Konto anlegen
1. Öffne [dash.cloudflare.com](https://dash.cloudflare.com/) und erstelle ein kostenloses Konto (GitHub Pages kostet bei privaten Repos Geld; Cloudflare Pages ist kostenlos).
2. Wähle links im Menü **Workers & Pages** → **Create** → Reiter **Pages** → **Upload assets** (Direct Upload).

## 2. Ordner `pwa-dist/` hochladen
1. Entweder den fertigen Ordner **`pwa-dist/`** aus `C:\Users\amarm\Projekte\lernapp` nehmen (neu bauen mit `npm run build:pwa`) **oder** `Amky_1.1.1_iPhone-PWA.zip` aus dem GitHub-Release entpacken.
   *(Enthält bereits die fertige App v1.1.1, den Service Worker `sw.js` und die Sicherheitsheader `_headers` mit strenger CSP.)*
2. Gib bei Cloudflare Pages einen Projektnamen ein, z. B. **`amky`** (daraus wird eine Adresse wie `https://amky.pages.dev`).
3. Zieh den kompletten Ordner **`pwa-dist/`** (bzw. den entpackten Ordner mit `_headers`) in das Upload-Feld und klicke auf **Deploy site**.
4. Notiere dir die fertige `https://…pages.dev`-Adresse.

## 3. Auf dem iPhone installieren (Safari → Home-Bildschirm)
1. Öffne deine `https://…pages.dev`-Adresse auf dem iPhone in **Safari** (nicht Chrome).
2. Tippe unten in der Mitte auf das **Teilen**-Symbol (Quadrat mit Pfeil nach oben).
3. Wähle **«Zum Home-Bildschirm»** und tippe auf **«Hinzufügen»**.
4. Öffne Amky ab sofort **immer über das App-Icon auf dem Home-Bildschirm**:
   - Die Home-Bildschirm-App hat einen eigenen, geschützten Speicher (getrennt vom Safari-Tab).

## 4. Offline & Daten-Test auf dem iPhone
1. Öffne Amky einmal online über das Home-Bildschirm-Icon und vergib einen Gerätenamen (z. B. `iPhone-Amar`).
2. Schalte den **Flugmodus** ein, schliesse Amky komplett und öffne sie erneut – sie muss sofort offline starten.
3. Teste einmal **«Erstellen / Import»** (z. B. per KI-Antwort einfügen oder ZIP-Import) sowie **«Einstellungen → Export»** (über «Teilen» in die iPhone-Dateien-App sichern).

## Spätere Updates einspielen
Wenn es eine neue Version von Amky gibt:
1. `npm run build:pwa` ausführen.
2. In Cloudflare Pages dein Projekt öffnen → **Create new deployment** → neuen Ordner `pwa-dist/` hochladen.
3. Auf dem iPhone Amky einmal öffnen, kurz warten, komplett schliessen und erneut öffnen – die neue Version übernimmt sauber, ohne deine Daten zu löschen.
