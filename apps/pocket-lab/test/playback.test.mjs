import test from "node:test";
import assert from "node:assert/strict";
import { createDampedPendulumRun } from "@anksharskarp/sensor-atlas-core";
import { playbackIndex } from "../src/playback.ts";

test("a drag and the playback clock select the same pendulum reading", () => {
  const { angle, rotation } = createDampedPendulumRun().samples;
  const last = angle.length - 1;
  for (const [i, sample] of angle.entries()) {
    const time = playbackIndex(sample.t, 12, last);
    const drag = playbackIndex(i / last * 328, 328, last);
    assert.equal(time, i);
    assert.equal(drag, i);
    assert.equal(rotation[drag].t, sample.t);
  }
  assert.equal(playbackIndex(-4, 328, last), 0);
  assert.equal(playbackIndex(350, 328, last), last);
  assert.equal(playbackIndex(12, 0, last), 0);
  assert.equal(playbackIndex(0.011, 12, last), 1);
});
