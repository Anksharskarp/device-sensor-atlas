import test from "node:test";
import assert from "node:assert/strict";
import { measurePulses, serializeRun, parseRun } from "@anksharskarp/sensor-atlas-core";
import { motionRun } from "../src/motionRun.js";
import { signals, valueAt, cycle } from "../src/instruments/motion.js";

test("the phone model preserves the field and gravity as the axes rotate", () => {
  const run = parseRun(serializeRun(motionRun()));
  for (const { key, unit } of signals) {
    assert.equal(unit, run.channels[key].unit);
    for (const { t, value } of run.samples[key]) assert.ok(valueAt(key, t) === value);
  }
  for (const [key, level] of [["acceleration", 1], ["field", 50]]) {
    const samples = run.samples[key];
    assert.equal(samples.length, 601);
    assert.deepEqual(measurePulses(samples, { segment: 0, level, polarity: "high" }), []);
    for (const sample of samples) assert.equal(sample.value, level);
    assert.notEqual(run.samples[key + ".x"][0].value, run.samples[key + ".x"][50].value);
  }
  for (const [i, sample] of run.samples.rotation.entries()) {
    assert.equal(sample.value, Math.abs(run.samples["rotation.y"][i].value));
  }
  for (const reading of run.samples.field) assert.ok(Math.abs(reading.value - 50) < 1e-12);
  assert.equal(run.samples["rotation.y"][0].value, 0.36 * (2 * Math.PI / cycle));
});

test("the simulated phone reverses at the turning point shown in the app", () => {
  const run = parseRun(serializeRun(motionRun()));
  const rotation = run.samples["rotation.y"];
  assert.equal(rotation[75].t, 1.5);
  assert.ok(rotation[74].value > 0 && Math.abs(rotation[75].value) < 1e-12 && rotation[76].value < 0);
  assert.equal(run.samples["acceleration.x"][75].value.toFixed(3), "-0.352");
  assert.equal(rotation.at(-1).t, 12);
});
