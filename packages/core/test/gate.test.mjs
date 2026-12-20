import test from "node:test";
import assert from "node:assert/strict";
import { createInstrument, measurePulses, parseRun, serializeRun } from "@anksharskarp/sensor-atlas-core";

const gate = { segment: 0, level: 2 };
const samples = values => values.map((value, t) => ({ t, value, segment: 0 }));

test("interpolate both edges on irregular source times after saving", () => {
  const lab = createInstrument({ channels: { light: { quantity: "voltage", unit: "V", clock: "probe" } } });
  lab.start("Light gate");
  lab.writeBatch("light", [0, 4, 4, 0].map((value, i) => ({ value, t: [10, 12, 13, 17][i] })));
  const trace = parseRun(serializeRun(lab.stop())).samples.light;
  assert.deepEqual(measurePulses(trace, gate), [{ enter: 11, exit: 15, durationSeconds: 4 }]);
  assert.deepEqual(measurePulses(trace.slice(1), gate), []);
  assert.deepEqual(measurePulses(trace.slice(0, -1), gate), []);
});

test("time repeated low pulses, ignoring a touch of the threshold", () => {
  const trace = samples([4, 2, 4, 2, 2, 4, 0, 4]);
  assert.deepEqual(measurePulses(trace, { ...gate, polarity: "low" }), [
    { enter: 3, exit: 4, durationSeconds: 1 }, { enter: 5.5, exit: 6.5, durationSeconds: 1 },
  ]);
});

test("do not join interrupted pulses across a clock reset", () => {
  const trace = [...samples([0, 4]), ...samples([4, 0]).map(s => ({ ...s, segment: 1 }))];
  for (const segment of [0, 1]) assert.deepEqual(measurePulses(trace, { ...gate, segment }), []);
  assert.throws(() => measurePulses(samples([0, NaN]), gate), RangeError);
  assert.throws(() => measurePulses(samples([4, 0]).reverse(), gate), RangeError);
  for (const options of [{ segment: -1 }, { level: Infinity }, { polarity: "both" }]) {
    assert.throws(() => measurePulses([], { ...gate, ...options }), RangeError);
  }
});
