import test from "node:test";
import assert from "node:assert/strict";
import { serializeRun, parseRun } from "@anksharskarp/sensor-atlas-core";
import { motionRun } from "../../../site/motion.mjs";
import { signals, valueAt, cycle } from "../../../site/assets/motion.js";

test("the phone model preserves the field and gravity as the axes rotate", () => {
  const run = parseRun(serializeRun(motionRun()));
  for (const { key, unit } of signals) {
    assert.equal(unit, run.channels[key].unit);
    for (const { t, value } of run.samples[key]) assert.ok(valueAt(key, t) === value);
  }
  for (const reading of run.samples.acceleration) assert.ok(Math.abs(reading.value - 1) < 1e-12);
  for (const reading of run.samples.field) assert.ok(Math.abs(reading.value - 50) < 1e-12);
  assert.equal(run.samples["rotation.y"][0].value, 0.36 * (2 * Math.PI / cycle));
});
