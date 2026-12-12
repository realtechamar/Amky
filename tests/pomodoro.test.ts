import assert from "node:assert/strict";
import { test } from "node:test";
import { PHASES, phaseAt, PomodoroClock } from "../src/pomodoro.ts";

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
