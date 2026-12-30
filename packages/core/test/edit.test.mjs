import assert from "node:assert/strict";
import test from "node:test";
import { channelCsv, editRun, integrateInterval, parseRun, serializeRun } from "../dist/index.js";

function bench() {
  const trace = [0, 1, 2, 3, 4].map(t => ({ t, value: t === 2 ? 90 : 60, segment: 0 }));
  return {
    version: 1, name: "Load",
    channels: {
      load: { quantity: "power", unit: "W", clock: "meter" },
      volts: { quantity: "voltage", unit: "V", clock: "board" },
    },
    samples: { load: [...trace, { t: 0, value: 5, segment: 1 }], volts: [{ t: 2, value: 5, segment: 0 }] },
    trigger: { channel: "load", level: 80, edge: "rising", segment: 0, t: 2 },
  };
}

test("correcting a spike changes the measured area and CSV, leaving the original and other clock intact", () => {
  const raw = bench();
  const before = serializeRun(raw);
  const copy = editRun(raw, "load", { kind: "replace", at: raw.samples.load[2], sample: { t: 2.5, value: 60 } });
  const reopened = parseRun(serializeRun(copy));
  const area = run => integrateInterval(run.samples.load, 0, 0, 4, { interpolation: "linear" }).area;
  assert.equal(area(raw), 270);
  assert.equal(area(reopened), 240);
  assert.match(channelCsv(reopened, "load"), /0,2.5,60\r\n/);
  assert.deepEqual(reopened.channels, raw.channels);
  assert.deepEqual(reopened.samples.volts, raw.samples.volts);
  assert.equal(reopened.trigger, undefined);
  assert.equal(serializeRun(raw), before);
});

test("an inserted sample belongs to the requested segment even when a clock restarts", () => {
  const run = bench();
  const amended = editRun(run, "load", { kind: "insert", segment: 1, sample: { t: -1, value: -2 } });
  assert.deepEqual(amended.samples.load.slice(-2).map(s => s.t), [-1, 0]);
  const other = editRun(run, "volts", { kind: "insert", segment: 0, sample: { t: 0, value: 0 } });
  assert.deepEqual(parseRun(serializeRun(other)).trigger, run.trigger);
});

test("excluding an interior reading never interpolates across the missing interval or merges a later restart", () => {
  const run = bench();
  const peak = run.samples.load[2];
  const copy = editRun(run, "load", { kind: "exclude", a: peak, b: peak });
  const trace = parseRun(serializeRun(copy)).samples.load;
  assert.deepEqual(trace.map(s => [s.segment, s.t]), [[0, 0], [0, 1], [1, 3], [1, 4], [2, 0]]);
  assert.equal(integrateInterval(trace, 0, 0, 4, { interpolation: "linear" }).coveredSeconds, 1);
  assert.equal(integrateInterval(trace, 1, 0, 4, { interpolation: "linear" }).area, 60);
  const end = editRun(run, "load", { kind: "exclude", a: run.samples.load[4], b: peak });
  assert.deepEqual(end.samples.load.map(s => s.segment), [0, 0, 1]);
});

test("trimming reversed cursors and applying gain and offset preserves source times", () => {
  const run = bench();
  const middle = editRun(run, "load", { kind: "trim", a: run.samples.load[3], b: run.samples.load[1] });
  const zeroed = editRun(middle, "load", { kind: "calibrate", gain: 0.5, offset: -30 });
  assert.deepEqual(zeroed.samples.load.map(s => [s.t, s.value]), [[1, 0], [2, 15], [3, 0]]);
  assert.equal(middle.samples.load[0].value, 60);
});

test("bad edits cannot empty a channel, cross gaps, move a sample past its neighbor or overflow", () => {
  const run = bench();
  const [a, b, , , , last] = run.samples.load;
  const before = serializeRun(run);
  for (const edit of [
    { kind: "replace", at: a, sample: { t: 1, value: 0 } },
    { kind: "replace", at: b, sample: { t: -1, value: 3 } },
    { kind: "replace", at: { ...a }, sample: { t: 0, value: 3 } },
    { kind: "insert", segment: 1, sample: { t: 0, value: 4 } },
    { kind: "insert", segment: 4, sample: { t: 0, value: 4 } },
    { kind: "insert", segment: 0, sample: { t: 0.3, value: NaN } },
    { kind: "trim", a, b: last },
    { kind: "exclude", a, b: last },
    { kind: "calibrate", gain: Number.MAX_VALUE, offset: 0 },
    { kind: "calibrate", gain: 0, offset: 5 },
    { kind: "calibrate", gain: 1, offset: Infinity },
    { kind: "unknown" },
  ]) assert.throws(() => editRun(run, "load", edit), RangeError);
  const only = run.samples.volts[0];
  assert.throws(() => editRun(run, "volts", { kind: "exclude", a: only, b: only }), /one reading/);
  assert.throws(() => editRun(run, "toString", { kind: "trim", a, b }), /channel/);
  assert.equal(serializeRun(run), before);
});
