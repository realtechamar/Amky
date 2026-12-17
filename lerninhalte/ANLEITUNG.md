# Deine Lerninhalte

Alles in diesem Ordner liefert Amky beim Bauen mit. Beim ersten Start richtet die App es als **Vorinstalliert** ein.
Ab Werk liegen hier drei öffentliche Beispielthemen (`codesys-guide.json`, `algebra-regeln.json`, `linux-bash-guide.json`), die Nutzer in der App jederzeit löschen können.

## So geht es

1. Lege eine Lerndatei hier ab, z. B. `logikgatter.json`. Claude oder Gemini erstellen sie im Format `lernapp-v1`.
2. Gibt es ein Audio dazu, gib der MP3- oder WAV-Datei denselben Namen und lege sie daneben: `logikgatter.mp3`.
3. Baue die App neu: `npm run tauri build`.

Unterordner darfst du frei anlegen, z. B. `lerninhalte/digitaltechnik/`. Sie dienen nur deiner Ordnung.
Wo ein Kapitel in der App erscheint, steht in der Lerndatei: `topic` (Thema), `subtopic` (Unterthema), `chapter` (Kapitel).

## Beispiel

```json
{
  "format": "lernapp-v1",
  "topic": "Digitaltechnik",
  "subtopic": "Logikgatter",
  "chapter": "Grundgatter",
  "cards": [
    { "id": "dt-gatter-001", "front": "Wann ist der Ausgang eines UND-Gatters 1?", "back": "Wenn alle Eingänge 1 sind" }
  ],
  "quiz": [
    { "id": "dt-gatter-q001", "type": "typing", "question": "Wie viele Eingänge hat ein NICHT-Gatter?", "answer": "1" },
    { "id": "dt-gatter-q002", "type": "choice", "question": "Welche Gatter sind universell?",
      "options": ["NAND", "UND", "NOR", "ODER"], "correct": [0, 2] }
  ],
  "typing": [
    "UND-Gatter = Ausgang 1 nur wenn alle Eingänge 1 sind",
    "NICHT-Gatter = kehrt den Eingang um"
  ],
  "script": "In diesem Kapitel lernst du die Grundgatter der Digitaltechnik kennen …"
}
```

- Jede `id` kommt nur einmal vor und ändert sich nie, daran hängt dein Fortschritt.
- `correct` zählt ab 0: `[0, 2]` heisst erste und dritte Antwort.
- `script` (optional, höchstens 8000 Zeichen): Fliesstext zum Vorlesen oder für Google AI Studio (Speech).
- `typing` (optional, Liste mit Zeilen bis je 120 Zeichen): kurze Merksätze/Definitionen für den Lernmodus «Tippen».
- Nur ein Audio ohne Karten: `"cards": []` und `"quiz": []` setzen.
- Bilder stehen im Text als `![](bilder/schema.png)`. Die Datei `schema.png` legst du hier ab.

## Gut zu wissen

- Beim Bauen prüft Amky alle Dateien. Stimmt etwas nicht, bricht der Bau ab und nennt Datei und Fehler.
- Änderst du hier eine Datei und installierst die neue App, ersetzt sie die alte Fassung. Was du in der App
  gelöscht, verschoben oder bearbeitet hast, bleibt, wie es ist.
- Grosse MP3-Dateien machen den Installer grösser. Für einzelne neue Kapitel brauchst du keinen Neubau:
  „Importieren“ auf der Startseite genügt.
