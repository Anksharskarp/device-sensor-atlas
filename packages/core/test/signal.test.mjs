import test from "node:test";
import assert from "node:assert/strict";
import { createSignalRun, signalShapes, measurePeriod, parseRun, serializeRun } from "@anksharskarp/sensor-atlas-core";

test("the voltage source preserves its peaks, offset, period and units through a session", () => {
  for (const shape of signalShapes) {
    const run = parseRun(serializeRun(createSignalRun({ shape, frequency: 2, amplitude: 4, offset: 1 })));
    const samples = run.samples.voltage;
    assert.deepEqual(run.channels.voltage, { quantity: "voltage", clock: "model", unit: "V" });
    assert.equal(samples.length, 2401);
    assert.equal(samples.at(-1).t, 12);
    assert.equal(samples[25].value, 5);
    assert.equal(samples[75].value, -3);
    assert.equal(samples[0].value, shape === "square" ? 5 : 1);
    assert.ok(Math.abs(measurePeriod(samples, { segment: 0 }).periodSeconds - 0.5) < 1e-8);
  }
});

test("reject invalid generator parameters", () => {
  for (const options of [{ shape: "dc" }, { frequency: 0 }, { frequency: 11 }, { amplitude: -1 }, { offset: NaN }, { offset: "3" }]) {
    assert.throws(() => createSignalRun(options), RangeError);
  }
});
