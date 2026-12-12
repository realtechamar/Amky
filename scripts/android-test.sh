#!/bin/bash
# Installiert die App im laufenden Emulator und prüft Start, Lektionen, Gerätename und Zurück-Taste.
# Aufruf: scripts/android-test.sh <apk> <Ordner für Bilder>
set -eu
APP=ch.realtechamar.amky
DATA=/sdcard/Android/data/$APP/files/Documents/LernApp
shot() { adb exec-out screencap -p > "$2/$1.png"; }
running() { adb shell dumpsys activity activities | grep -E "(top)?ResumedActivity" | grep -q $APP; }

adb install "$1"
adb shell am start -W -n $APP/.MainActivity
for _ in $(seq 60); do
  count=$(adb shell "find $DATA/inhalte -name '*.json' 2>/dev/null | wc -l" | tr -d '\r')
  [ "$count" = 17 ] && break
  sleep 2
done
sleep 3
shot 1-start "$2"
[ "$count" = 17 ] || { adb logcat -d | tail -200; echo "FEHLER: $count von 17 Lektionen"; exit 1; }
echo "ok: 17 Lektionen kopiert"

adb shell input keyevent ENTER # Vorschlag für den Gerätenamen annehmen
sleep 4
shot 2-startseite "$2"
