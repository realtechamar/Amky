"""Startet die installierte App unter Linux und prüft die wichtigsten Abläufe.

Braucht: webkit2gtk-driver, xvfb. Aufruf: xvfb-run python3 scripts/linux-test.py <Ordner für Bilder> <Ubuntu|Xubuntu>
Achtung: benutzt den Datenordner ~/LernApp, darum nur auf einem Testsystem starten.
"""
import base64
import json
import os
import pathlib
import subprocess
import sys
import time
import urllib.request

OUT = pathlib.Path(sys.argv[1])
DATA = pathlib.Path.home() / "LernApp"
DRIVER = "http://127.0.0.1:4444"

if DATA.exists():
    sys.exit(f"{DATA} gibt es schon. Der Test läuft nur auf einem frischen System.")


def call(method, path, body=None):
    data = None if body is None else json.dumps(body).encode()
    request = urllib.request.Request(DRIVER + path, data, {"Content-Type": "application/json"}, method=method)
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            return json.load(response)["value"]
    except urllib.error.HTTPError as error:
        sys.exit(f"{path}: {error.read().decode()}")


def wait(what, check, seconds=30):
    end = time.time() + seconds
    while time.time() < end:
        if value := check():
            print("ok:", what, flush=True)
            return value
        time.sleep(0.3)
    shot("fehler")
    sys.exit(f"FEHLER: {what}")


env = dict(os.environ, TAURI_AUTOMATION="true", TAURI_WEBVIEW_AUTOMATION="true")
driver = subprocess.Popen(["WebKitWebDriver", "--port=4444"], env=env)
time.sleep(2)
session = call("POST", "/session", {"capabilities": {"alwaysMatch": {
    "webkitgtk:browserOptions": {"binary": "/usr/bin/amky", "args": []}}}})["sessionId"]


def js(script):
    return call("POST", f"/session/{session}/execute/sync", {"script": script, "args": []})


def click(text):
    wait(f"Knopf „{text}“", lambda: js(
        "const t=" + json.dumps(text) + ";"
        "const list=['#ansicht button','#vollbild-kopf button','#kopf button','#seitenleiste button']"
        ".flatMap(s=>[...document.querySelectorAll(s)])"
        ".filter(b=>!b.disabled&&!b.hidden&&b.offsetParent!==null);"
        "const b=list.find(b=>b.textContent.trim()===t||(b.getAttribute('aria-label')||'')===t)"
        "||list.find(b=>b.textContent.includes(t)||(b.getAttribute('aria-label')||'').includes(t));"
        "b?.click();return !!b"))


def shot(name):
    time.sleep(1)  # Schriften und Animationen abwarten
    (OUT / f"{name}.png").write_bytes(base64.b64decode(call("GET", f"/session/{session}/screenshot")))


try:
    name = wait("fragt nach dem Gerätenamen", lambda: js("return document.querySelector('.feld')?.value"))
    print("Vorschlag:", name)
    assert name.endswith(f"-{sys.argv[2]}"), f"Vorschlag passt nicht zu {sys.argv[2]}"
    click("Weiter")
    wait("Startseite mit Beispielthemen", lambda: js("return document.body.innerText.includes('CODESYS-Guide')"))
    initial = js("return document.querySelectorAll('.kachel').length")
    # Dateien direkt in den Datenordner, wie Syncthing es tut. Audio: 5 Sekunden stille MP3-Daten
    (DATA / "audio/test").mkdir(parents=True)
    (DATA / "audio/test/ton.mp3").write_bytes((b"\xff\xfb\x90\x00" + b"\0" * 413) * 192)
    for topic, cards, extra in (("Mathe", 4, {}), ("Test", 1, {"audio": "audio/test/ton.mp3"})):
        folder = DATA / "inhalte" / topic / "Teil"
        folder.mkdir(parents=True)
        (folder / "Eins.json").write_text(json.dumps({
            "format": "lernapp-v1", "topic": topic, "subtopic": "Teil", "chapter": "Eins", "quiz": [],
            "cards": [{"id": f"{topic}-{i}", "front": "$x^2$", "back": "`ls`"} for i in range(cards)], **extra}))
    js("location.reload()")
    wait("Startseite zeigt alle Themen", lambda: js("return document.body.innerText.includes('Mathe')"))
    if js("return document.body.innerText.includes('Mehr')"):
        click("Mehr")
    wait("Mathe und Test sichtbar", lambda: js("return document.body.innerText.includes('Mathe') && document.body.innerText.includes('Test')"))
    shot("start")
    subprocess.run(["import", "-window", "root", str(OUT / "bildschirm.png")], check=True)

    click("Mathe")
    click("Teil")
    click("Eins")
    shot("kapitel")
    click("Karteikarten")
    click("Alle lernen")
    for _ in range(3):
        click("Antwort zeigen")
        click("Gut")
    wait("Fortschritt gespeichert", lambda: len(json.loads(
        (DATA / "fortschritt" / f"{name}.json").read_text())["cards"]) == 3)
    shot("karten")

    click("Beenden")
    js("document.querySelector('#marke').click()")
    click("Mathe")
    click("Teil")
    click("Weitere Aktionen")
    click("In anderen Ordner verschieben")
    js("const s=document.querySelector('select');"
       "const opt=[...s.options].find(o=>o.textContent.trim()==='Test');"
       "if(opt){s.value=opt.value;s.dispatchEvent(new Event('change'));}")
    click("Verschieben")
    wait("Kapitel gibt es dort schon", lambda: js("return document.querySelector('.fehler')?.innerText.includes('gibt es schon')"))
    js("const s=document.querySelector('select');s.value='neu';s.dispatchEvent(new Event('change'));"
       "document.querySelector('input.feld').value='Analysis'")
    click("Verschieben")
    wait("Unterthema verschoben", (DATA / "inhalte/Analysis/Teil/Eins.json").exists)
    wait("App zeigt den neuen Ort", lambda: js("return document.querySelector('.pfad-leiste')?.textContent?.includes('Analysis')"))
    assert not (DATA / "inhalte/Mathe").exists(), "leerer Ordner bleibt liegen"

    click("Weitere Aktionen")
    click("Umbenennen")
    wait("Seite zum Bearbeiten", lambda: js("return document.querySelector('h1').textContent") == "Unterthema bearbeiten")
    js("document.querySelector('input.feld').value='C/C++'")
    click("Speichern")
    wait("Unterthema umbenannt", lambda: js("return document.querySelector('h1').textContent") == "C/C++")
    assert (DATA / "inhalte/Analysis/C_C++/Eins.json").exists()

    stored = lambda: json.loads((DATA / "inhalte/Analysis/C_C++/Eins.json").read_text("utf8"))
    before = stored()
    click("Eins")
    click("Weitere Aktionen")
    click("Kapitel bearbeiten")
    wait("Editor", lambda: js("return document.querySelector('h1').textContent") == "Kapitel bearbeiten")
    js("document.querySelectorAll('textarea')[1].value='Geändert'")
    shot("editor")
    click("Speichern")
    wait("Karte geändert", lambda: stored()["cards"][0]["back"] == "Geändert")
    assert [card["id"] for card in stored()["cards"]] == [card["id"] for card in before["cards"]]
    assert stored()["quiz"] == before["quiz"]
    wait("Zurück im Kapitel", lambda: js("return document.querySelector('h1').textContent") == "Eins")
    click("Zurück")
    click("Weitere Aktionen")
    click("Löschen")
    click("Ja, löschen")
    wait("Unterthema gelöscht", lambda: not (DATA / "inhalte/Analysis").exists())

    js("document.querySelector('#marke').click()")
    if js("return document.body.innerText.includes('Mehr')"):
        click("Mehr")
    click("Test")
    click("Audio")
    wait("Audio geladen", lambda: js("return document.querySelector('.zeiten span:last-child').textContent") == "0:05")
    click("Abspielen")
    wait("Audio läuft", lambda: js("return document.querySelector('.zeiten span').textContent") == "0:02")
    shot("audio")
    print("ALLES OK")
finally:
    call("DELETE", f"/session/{session}")
    driver.terminate()
