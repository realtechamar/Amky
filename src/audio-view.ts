// Ansicht für Audio: eine Karte pro Audio mit Wiedergabe und Herunterladen
import { button, element, pageTitle } from "./dom.ts";
import { audioType } from "./format.ts";
import { formatPath, type Folder } from "./library.ts";
import { addActivity } from "./progress.ts";
import { updateProgress } from "./progress-store.ts";
import { showPage } from "./shell.ts";
import { withKey, withoutKey } from "./shortcuts.ts";
import { dayKey, formatTime, Stopwatch } from "./stats.ts";
import { openTtsPage, readMedia, saveAudio } from "./storage.ts";

const SKIP_SECONDS = 10;
/** So oft wird die Lernzeit während der Wiedergabe gespeichert. */
const SAVE_INTERVAL_MS = 60_000;

interface Player {
  card: HTMLElement;
  play: HTMLButtonElement;
  rewind: HTMLButtonElement;
  forward: HTMLButtonElement;
  seek: HTMLInputElement;
  position: HTMLElement;
  duration: HTMLElement;
  status: HTMLElement;
}

export function showAudio(folder: Folder, back: () => void): void {
  const tracks = folder.chapters.flatMap((chapter) =>
    chapter.audio ? [{ path: chapter.audio, name: chapter.chapter }] : [],
  );
  // Ein Audio-Element für alle Karten, damit immer nur eine Datei im Speicher liegt.
  const audio = new Audio();
  const players = tracks.map(createPlayer);
  let current = -1;
  let url = "";
  let listening: { stopwatch: Stopwatch; since: number } | null = null;

  function createPlayer({ path, name }: { path: string; name: string }, index: number): Player {
    const position = element("span", "0:00");
    const duration = element("span", "–");
    const seek = element("input", "", "spulen");
    seek.type = "range";
    seek.min = seek.max = seek.value = "0";
    seek.step = "any";
    seek.ariaLabel = `Position in ${name}`;
    seek.addEventListener("input", () => (audio.currentTime = Number(seek.value)));
    const play = button("Abspielen", () => toggle(index), "primaer");
    const rewind = button(`${SKIP_SECONDS} s zurück`, () => skip(-SKIP_SECONDS));
    const forward = button(`${SKIP_SECONDS} s vor`, () => skip(SKIP_SECONDS));
    const status = element("p");
    status.role = "status";
    const card = element("section", [
      element("div", [
        element("h2", name),
        element("span", path.split("/").pop()!, "hinweis"),
      ], "kopfzeile"),
      seek,
      element("div", [position, duration], "zeiten"),
      element("div", [
        rewind,
        play,
        forward,
        button("Herunterladen", () => void download(index), "umrandet"),
      ], "knoepfe"),
      status,
    ], "bereich audio");
    card.ariaLabel = name;
    return { card, play, rewind, forward, seek, position, duration, status };
  }

  function showStatus(index: number, message: string, failed = false): void {
    const { status } = players[index];
    status.textContent = message;
    status.className = failed ? "fehler" : "";
  }

  function toggle(index: number): void {
    // Ohne Dauer ist die Datei noch nicht geladen oder fehlte beim letzten Versuch.
    if (index !== current || !Number.isFinite(audio.duration)) void load(index, true);
    else if (audio.paused) void start();
    else audio.pause();
  }

  async function start(): Promise<void> {
    const index = current;
    try {
      await audio.play();
    } catch (error) {
      // Unterbrochen, weil inzwischen pausiert oder ein anderes Audio gewählt wurde
      if ((error as Error).name !== "AbortError") showStatus(index, "Wiedergabe nicht möglich.", true);
    }
  }

  function skip(seconds: number): void {
    audio.currentTime = Math.min(Math.max(audio.currentTime + seconds, 0), audio.duration || 0);
  }

  async function load(index: number, autoplay: boolean): Promise<void> {
    unload();
    current = index;
    withKey(players[index].play, " ");
    showStatus(index, "");
    try {
      const bytes = await readMedia(tracks[index].path);
      if (current !== index) return; // inzwischen anderes Audio gewählt oder Ansicht verlassen
      url = URL.createObjectURL(new Blob([bytes], { type: audioType(tracks[index].path) }));
      audio.src = url;
    } catch {
      if (current === index) showStatus(index, `Audio fehlt: ${tracks[index].path}`, true);
      return;
    }
    if (autoplay) await start();
  }

  /** Gibt die geladene Datei frei. Die Karte steht danach wieder am Anfang. */
  function unload(): void {
    saveListening();
    listening = null;
    const index = current;
    current = -1;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    URL.revokeObjectURL(url);
    if (index >= 0) {
      withoutKey(players[index].play);
      updateControls(index);
    }
  }

  function saveListening(): void {
    if (!listening) return;
    const index = current;
    const seconds = listening.stopwatch.lap();
    listening.since = Date.now();
    updateProgress((own) =>
      addActivity(own.days, dayKey(new Date()), "audio", { correct: 0, total: 0, seconds }),
    ).catch((error) => showStatus(index, `Lernzeit nicht gespeichert: ${error}`, true));
  }

  async function download(index: number): Promise<void> {
    try {
      const target = await saveAudio(tracks[index].path);
      if (target !== null) showStatus(index, `Gespeichert: ${target}`);
    } catch (error) {
      showStatus(index, `Herunterladen fehlgeschlagen: ${error}`, true);
    }
  }

  function updateControls(index = current): void {
    if (index < 0) return;
    const { play, rewind, forward, seek, position, duration } = players[index];
    const ready = index === current && Number.isFinite(audio.duration) && audio.duration > 0;
    const time = ready ? audio.currentTime : 0;
    for (const control of [rewind, forward, seek]) control.disabled = !ready;
    play.textContent = ready && !audio.paused ? "Anhalten" : "Abspielen";
    if (ready) {
      seek.max = String(audio.duration);
      duration.textContent = formatTime(audio.duration);
    }
    seek.value = String(time);
    position.textContent = formatTime(time);
    seek.setAttribute("aria-valuetext", position.textContent);
    // Füllt den Balken bis zur Position (styles.css)
    seek.style.setProperty("--gespielt", `${ready ? (time / audio.duration) * 100 : 0}%`);
  }

  for (const event of ["loadedmetadata", "durationchange", "seeked"]) {
    audio.addEventListener(event, () => updateControls());
  }
  // WebKitGTK (Linux) meldet bei MP3 ohne Längenangabe zuerst 0 und danach still die richtige Dauer.
  audio.addEventListener("loadedmetadata", () => {
    if (audio.duration === 0) awaitDuration();
  });
  const awaitDuration = (attempts = 40) => setTimeout(() => {
    updateControls();
    if (audio.duration === 0 && attempts > 1) awaitDuration(attempts - 1);
  }, 500);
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
    if (current >= 0) showStatus(current, "Die Datei lässt sich nicht abspielen.", true);
  });

  const linkStatus = element("p", "", "fehler");
  linkStatus.role = "status";
  const create = button("Neues Audio in Google AI Studio erstellen", () => {
    openTtsPage().catch((error) => (linkStatus.textContent = String(error)));
  }, "link");
  players.forEach((_, index) => updateControls(index));
  showPage([
    pageTitle(`${formatPath(folder.path)} · Audio`, "Anhören",
      "Spiel das Audio ab oder lade es herunter, z. B. für unterwegs."),
    ...players.map(({ card }) => card),
    create,
    linkStatus,
  ], back, unload, { fullscreen: true });
  void load(0, false);
}
