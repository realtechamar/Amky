"""Installiert die App im laufenden Emulator und bedient sie wie ein Nutzer.

Aufruf: python3 scripts/android-test.py <apk> <Ordner für Bilder>
"""
import json
import pathlib
import re
import subprocess
import sys
import tempfile
import time
import xml.etree.ElementTree as ET

APK, OUT = sys.argv[1], pathlib.Path(sys.argv[2])
APP = "ch.realtechamar.amky"
DATA = f"/sdcard/Android/data/{APP}/files/Documents/LernApp"
count = 0


def adb(*args, check=True):
    return subprocess.run(["adb", *args], check=check, capture_output=True).stdout


def shell(command):
    return adb("shell", command, check=False).decode(errors="replace").strip()


def shot(name):
    global count
    count += 1
    (OUT / f"{count}-{name}.png").write_bytes(adb("exec-out", "screencap", "-p"))


def fail(message):
    shot("fehler")
    (OUT / "logcat.txt").write_bytes(adb("logcat", "-d"))
    print(shell("uiautomator dump /sdcard/ui.xml >/dev/null; cat /sdcard/ui.xml")[:6000])
    sys.exit(f"FEHLER: {message}")


def wait(what, check, seconds=40):
    end = time.time() + seconds
    while time.time() < end:
        if value := check():
            print("ok:", what, flush=True)
            return value
        time.sleep(1)
    fail(what)


def find(text, exact=False):
    """Mitte des sichtbaren Elements mit diesem Text. Knöpfe zuerst, dann genaue Treffer."""
    shell("rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml")
    try:
        root = ET.fromstring(shell("cat /sdcard/ui.xml"))
    except ET.ParseError:
        return None
    found = []
    for node in root.iter("node"):
        for value in (node.get("text", ""), node.get("content-desc", "")):
            x1, y1, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
            if (value == text if exact else text in value) and x2 > x1 and y2 > y1:
                rank = (node.get("clickable") != "true", value != text)
                found.append((rank, ((x1 + x2) // 2, (y1 + y2) // 2)))
    return min(found)[1] if found else None


def soon(text, seconds=10):
    """Wie find, wartet aber kurz, weil die Dateiauswahl ihre Liste nachlädt."""
    end = time.time() + seconds
    while not (found := find(text)) and time.time() < end:
        time.sleep(1)
    return found


def tap(text, exact=False):
    x, y = wait(f"tippen: {text}", lambda: find(text, exact))
    shell(f"input tap {x} {y}")
    time.sleep(1.5)


def see(text):
    wait(f"sichtbar: {text}", lambda: find(text))


def back():
    shell("input keyevent BACK")
    time.sleep(1.5)


def scroll():
    shell("input swipe 540 1800 540 700 400")
    time.sleep(1)


def reach(text, exact=True):
    """Scrollt in kleinen Schritten nach unten, bis der Knopf oberhalb der unteren Tab-Leiste liegt."""
    for _ in range(12):
        pos = find(text, exact=exact)
        if pos and pos[1] < 2000:
            break
        shell("input swipe 540 1600 540 1000 400")
        time.sleep(1)
    tap(text, exact=exact)


adb("install", APK)
shell(f"am start -W -n {APP}/.MainActivity")
see("Wie heisst dieses Gerät?")
shot("start")
tap("Weiter")
see("CODESYS-Guide")
shot("startseite")

# Andere Schriftgrösse: Android baut die Ansicht neu auf. Danach muss „Zurück“ noch gehen.
for scale in ("1.15", "1.0"):
    shell(f"settings put system font_scale {scale}")
    time.sleep(5)
    see("CODESYS-Guide")
reach("Einstellungen")
see("Gerätename")
back()
see("Was möchtest du lernen?")
print("ok: Zurück-Taste nach dem Neuaufbau", flush=True)

with tempfile.TemporaryDirectory() as folder:
    chapter = pathlib.Path(folder, "eins.json")
    chapter.write_text(json.dumps({
        "format": "lernapp-v1", "topic": "Test", "subtopic": "Teil", "chapter": "Eins",
        "cards": [{"id": "t1", "front": "$x^2$", "back": "`ls`"}, {"id": "t2", "front": "a", "back": "b"}], "quiz": [], "audio": "audio/test/ton.mp3"}))
    sound = pathlib.Path(folder, "ton.mp3")
    sound.write_bytes((b"\xff\xfb\x90\x00" + b"\0" * 413) * 1000)  # 26 Sekunden Stille
    adb("push", str(chapter), str(sound), "/sdcard/Download/")
    size = sound.stat().st_size
tap("Erstellen oder Importieren")
for name in ("eins.json", "ton.mp3"):
    reach("Importieren")
    for _ in range(3):  # Die Dateiauswahl zeigt nicht immer zuerst „Downloads“.
        if soon(name):
            break
        shot("dateiauswahl")
        tap("Show roots")
        tap("Downloads")
        time.sleep(3)  # Solange das Menü noch zugeht, trifft der nächste Tipp daneben.
    tap(name, exact=True)  # Daneben liegt ein Knopf „Preview the file …“.
    if name == "eins.json":
        see("Wohin?")
        shot("wohin")
        tap("Importieren")
    see("Gespeichert")
    shot("import")
wait("MP3 vollständig kopiert", lambda: shell(f"stat -c %s {DATA}/audio/test/ton.mp3") == str(size))

tap("Start", exact=True)
saved = lambda: shell(f"cat {DATA}/fortschritt/Handy-Android.json")
tap("Test")
tap("Teil")
tap("Eins 2 Karten")
see("Karteikarten")
shot("kapitel")
tap("Karteikarten")
tap("Alle lernen")
tap("Antwort zeigen")
shot("karte")
tap("Gut")
wait("Fortschritt gespeichert", lambda: '"t1"' in saved())
for page in ("Karteikarten", "Kapitel", "Unterthemen", "Was möchtest du lernen?"):
    back()
    see(page)
print("ok: Zurück-Taste geht Ebene für Ebene", flush=True)

tap("Test")
reach("♪ Audio", exact=False)
see("0:26")
tap("Abspielen")
see("Anhalten")
wait("Lernzeit nach dem Anhalten gespeichert", lambda: (tap("Anhalten"), '"audio"' in saved())[1])
shot("audio")
tap("Herunterladen")
shot("speichern")
save = find("SAVE") or find("Save")
if not save:
    fail("Knopf zum Speichern")
shell(f"input tap {save[0]} {save[1]}")
see("Gespeichert: ton.mp3")
wait("MP3 heruntergeladen", lambda: str(size) in shell("stat -c %s /sdcard/Download/ton*"))

back()
tap("Start", exact=True)
tap("Test")
tap("Teil")
tap("Eins 2 Karten")
tap("Weitere Aktionen")
tap("Kapitel bearbeiten")
see("Kapitel bearbeiten")
shot("editor")
before = shell(f"cat {DATA}/inhalte/Test/Teil/Eins.json")
tap("Speichern")
see("Karteikarten")
wait("Unverändert gespeichert", lambda: json.loads(shell(f"cat {DATA}/inhalte/Test/Teil/Eins.json")) == json.loads(before))
tap("Start", exact=True)
tap("Test")
tap("Weitere Aktionen")
tap("Löschen")
shot("loeschen")
tap("Ja, löschen")
see("Was möchtest du lernen?")
wait("Kapitel und Audio gelöscht", lambda: shell(f"test ! -d {DATA}/inhalte/Test && test ! -f {DATA}/audio/test/ton.mp3 && echo ok") == "ok")
back()
wait("Zurück auf der Startseite schliesst die App", lambda: APP not in shell("dumpsys activity activities | grep -i resumedactivity"))
time.sleep(2)
shell("input swipe 540 1400 540 200 150")  # alle Apps, um das Icon zu sehen
time.sleep(3)
shot("apps")
shell(f"am start -W -n {APP}/.MainActivity")
see("Was möchtest du lernen?")
shot("neustart")
print("ALLES OK")
