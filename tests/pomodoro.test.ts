import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BREAK_TIPS,
  buildPhases,
  nextPhaseStartMs,
  PHASES,
  phaseAt,
  phaseAtFor,
  POMODORO_PRESETS,
  PomodoroClock,
} from "../src/pomodoro.ts";

const MINUTE = 60_000;

test("4 Runden à 25 Minuten, kurze Pausen und am Schluss eine lange", () => {
  assert.deepEqual(PHASES.map(({ minutes }) => minutes), [25, 5, 25, 5, 25, 5, 25, 15]);
  assert.deepEqual(phaseAt(0), { index: 0, secondsLeft: 1500 });
  assert.deepEqual(phaseAt(1), { index: 0, secondsLeft: 1500 });
  assert.deepEqual(phaseAt(25 * MINUTE - 1), { index: 0, secondsLeft: 1 });
  assert.deepEqual(phaseAt(25 * MINUTE), { index: 1, secondsLeft: 300 });
  assert.deepEqual(phaseAt(115 * MINUTE), { index: 7, secondsLeft: 900 });
  assert.equal(phaseAt(130 * MINUTE), null);
});

test("angehaltene Zeit zählt nicht", () => {
  const clock = new PomodoroClock();
  assert.equal(clock.elapsed(500), 0);
  clock.start(1000);
  clock.start(2000); // läuft schon
  clock.hold(4000);
  assert.equal(clock.elapsed(99_000), 3000);
  clock.start(100_000);
  assert.equal(clock.elapsed(101_000), 4000);
  assert.equal(clock.elapsed(0), 3000); // Uhr wurde zurückgestellt
  clock.reset();
  assert.equal(clock.running, false);
  assert.equal(clock.elapsed(200_000), 0);
});

test("Presets (klassisch, kurz, tief) erzeugen gültige Phasen und Fortschritt", () => {
  const deep = buildPhases(POMODORO_PRESETS.tief);
  assert.deepEqual(deep.map(({ minutes }) => minutes), [50, 10, 50, 10, 50, 20]);
  const sprint = buildPhases(POMODORO_PRESETS.kurz);
  assert.deepEqual(sprint.map(({ minutes }) => minutes), [15, 3, 15, 3, 15, 3, 15, 10]);

  const half = phaseAtFor(25 * MINUTE, deep);
  assert.ok(half);
  assert.equal(half.index, 0);
  assert.equal(half.secondsLeft, 25 * 60);
  assert.equal(Math.round(half.progress * 100), 50);

  assert.equal(nextPhaseStartMs(10 * MINUTE, deep), 50 * MINUTE);
  assert.equal(nextPhaseStartMs(50 * MINUTE, deep), 60 * MINUTE);
  assert.equal(nextPhaseStartMs(170 * MINUTE, deep), 190 * MINUTE);
  assert.equal(nextPhaseStartMs(190 * MINUTE, deep), null);
  assert.ok(BREAK_TIPS.length >= 4);
});

test("PomodoroClock.jumpTo springt sauber zur nächsten Phase und behält Laufzustand", () => {
  const clock = new PomodoroClock();
  clock.start(1000);
  clock.jumpTo(25 * MINUTE, 5000);
  assert.equal(clock.running, true);
  assert.equal(clock.elapsed(6000), 25 * MINUTE + 1000);

  clock.hold(6000);
  clock.jumpTo(30 * MINUTE, 10_000);
  assert.equal(clock.running, false);
  assert.equal(clock.elapsed(99_000), 30 * MINUTE);
});
