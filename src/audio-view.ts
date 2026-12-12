// Ansicht für Audio: Wiedergabe der Reihe nach, Herunterladen, neue Audios erstellen
import { button, element } from "./dom.ts";
import { formatPath, type Folder } from "./library.ts";
import { addActivity } from "./progress.ts";
import { updateProgress } from "./progress-store.ts";
import { withKey } from "./shortcuts.ts";
import { dayKey, formatTime, Stopwatch } from "./stats.ts";
import { openTtsPage, readMedia, saveAudio } from "./storage.ts";

const SKIP_SECONDS = 10;
/** So oft wird die Lernzeit während der Wiedergabe gespeichert. */
const SAVE_INTERVAL_MS = 60_000;

export function showAudio(view: HTMLElement, folder: Folder, exit: () => void): void {
  const tracks = folder.chapters.flatMap((chapter) =>
    chapter.audio ? [{ path: chapter.audio, name: chapter.chapter }] : [],
  );
  const audio = new Audio();
  let current = -1;
  let url = "";
  let listening: { stopwatch: Stopwatch; since: number } | null = null;

  const status = element("p");
  status.role = "status";
  const showStatus = (message: string, failed = false) => {
    status.textContent = message;
    status.className = failed ? "fehler" : "";
  };

  const name = element("p", "", "titel");
  const time = element("span", "0:00 / 0:00", "zeit");
  const seek = element("input", "", "spulen");
  seek.type = "range";
  seek.min = seek.value = "0";
  seek.step = "any";
  seek.ariaLabel = "Position";
  const toggle = () => (audio.paused ? void start() : audio.pause());
  const play = withKey(button("Play", toggle, "primaer"), " ");
  const back = button(`−${SKIP_SECONDS} s`, () => skip(-SKIP_SECONDS));
  const forward = button(`+${SKIP_SECONDS} s`, () => skip(SKIP_SECONDS));

  const rows = tracks.map((track, i) =>
    element("li", [
      button(track.name, () => void load(i, true), "link name"),
      button("Herunterladen", () => void download(track.path)),
    ]),
  );

  async function start(): Promise<void> {
    try {
      await audio.play();
    } catch (error) {
      // Unterbrochen, weil inzwischen pausiert oder ein anderes Audio gewählt wurde
      if ((error as Error).name !== "AbortError") showStatus("Wiedergabe nicht möglich.", true);
    }
  }

  function skip(seconds: number): void {
    audio.currentTime = Math.min(Math.max(audio.currentTime + seconds, 0), audio.duration || 0);
  }

  async function load(index: number, autoplay: boolean): Promise<void> {
    const track = tracks[index];
    unload();
    current = index;
    name.textContent = track.name;
    rows.forEach((row, i) => (row.ariaCurrent = i === index ? "true" : null));
    showStatus("");
    try {
      const bytes = await readMedia(track.path);
      if (current !== index) return; // inzwischen anderes Audio gewählt oder Ansicht verlassen
      url = URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
      audio.src = url;
    } catch {
      if (current === index) showStatus(`Audio fehlt: ${track.path}`, true);
      return;
    }
    if (autoplay) await start();
  }

  /** Gibt die geladene Datei frei, damit immer nur ein Audio im Speicher liegt. */
  function unload(): void {
    saveListening();
    listening = null;
    current = -1;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    URL.revokeObjectURL(url);
    updateControls();
  }

  function saveListening(): void {
    if (!listening) return;
    const seconds = listening.stopwatch.lap();
    listening.since = Date.now();
    updateProgress((own) =>
      addActivity(own.days, dayKey(new Date()), "audio", { correct: 0, total: 0, seconds }),
    ).catch((error) => showStatus(`Lernzeit nicht gespeichert: ${error}`, true));
  }

  async function download(path: string): Promise<void> {
    try {
      const target = await saveAudio(path);
      if (target !== null) showStatus(`Gespeichert: ${target}`);
    } catch (error) {
      showStatus(`Herunterladen fehlgeschlagen: ${error}`, true);
    }
  }

  function updateControls(): void {
    const ready = Number.isFinite(audio.duration);
    for (const control of [play, back, forward, seek]) control.disabled = !ready;
    play.textContent = audio.paused ? "Play" : "Pause";
    seek.max = String(ready ? audio.duration : 0);
    seek.value = String(audio.currentTime);
    const position = formatTime(audio.currentTime);
    time.textContent = `${position} / ${formatTime(ready ? audio.duration : 0)}`;
    seek.setAttribute("aria-valuetext", position);
  }

  seek.addEventListener("input", () => (audio.currentTime = Number(seek.value)));
  audio.addEventListener("loadedmetadata", () => {
    updateControls();
    if (document.activeElement === document.body) play.focus();
  });
  audio.addEventListener("durationchange", updateControls);
  audio.addEventListener("timeupdate", () => {
    updateControls();
    if (listening && Date.now() - listening.since > SAVE_INTERVAL_MS) saveListening();
  });
  audio.addEventListener("play", () => {
    listening = { stopwatch: new Stopwatch(), since: Date.now() };
    updateControls();
  });
  audio.addEventListener("pause", () => {
    saveListening();
    listening = null;
    updateControls();
  });
  audio.addEventListener("ended", () => {
    if (current + 1 < tracks.length) void load(current + 1, true);
  });
  audio.addEventListener("error", () => {
    if (current >= 0) showStatus("Die Datei lässt sich nicht abspielen.", true);
  });

  const create = button("Neues Audio in Google AI Studio erstellen", () => {
    openTtsPage().catch((error) => showStatus(String(error), true));
  });
  view.replaceChildren(
    element("h2", formatPath(folder.path)),
    element("div", [
      name,
      element("div", [seek, time], "position"),
      element("div", [back, play, forward], "knoepfe"),
    ], "karte"),
    status,
    element("ul", rows, "ordnerliste"),
    element("div", [
      create,
      button("Zurück", () => {
        unload();
        exit();
      }),
    ], "knoepfe"),
  );
  void load(0, false);
}
