import assert from "node:assert/strict";
import test from "node:test";
import { alignTraces, comparePeriods, createPendulumRun, parseRun, serializeRun } from "../dist/index.js";

const pick = run => ({ run, channel: "rotation", segment: 0 });

const probe = (times, overrides = {}) => ({
  channel: "input", segment: 0,
  run: {
    version: 1, name: "Meter",
    channels: { input: { quantity: "voltage", unit: "V", clock: "probe", ...overrides } },
    samples: { input: times.map((t, i) => ({ t, segment: 0, value: i * 2 })) },
  },
});

test("align one segment at acquired markers and preserve both original runs", () => {
  const a = probe([17, 20, 22]);
  const b = probe([12, 14, 17.5], { timestampKind: "source" });
  b.run.samples.input.push({ t: 0, segment: 1, value: 100 });
  b.run = parseRun(serializeRun(b.run));
  const before = JSON.stringify([a, b]);
  const aligned = alignTraces({ ...a, origin: 20 }, { ...b, origin: 14 });
  assert.deepEqual(aligned.reference.map(s => s.t), [17, 20, 22]);
  assert.deepEqual(aligned.trial.map(s => [s.t, s.sourceTime, s.value]), [[18, 12, 0], [20, 14, 2], [23.5, 17.5, 4]]);
  assert.equal(aligned.referenceTime, 20);
  assert.equal(aligned.trialTime, 14);
  assert.deepEqual(alignTraces(a, b).trial.map(s => s.t), [17, 19, 22.5]);
  assert.equal(alignTraces(a, { ...b, segment: 1 }).trial[0].sourceTime, 0);
  assert.equal(JSON.stringify([a, b]), before);
});

test("alignment rejects incompatible channels, missing samples and unrepresentable offsets", () => {
  const a = probe([0, 1]);
  for (const mismatch of [{ quantity: "current" }, { unit: "kV" }, { clock: "phone" }, { timestampKind: "receipt" }]) {
    assert.throws(() => alignTraces(a, probe([1], mismatch)), /unit|clock/);
  }
  assert.throws(() => alignTraces({ ...a, channel: "constructor" }, a), /Unknown channel/);
  assert.throws(() => alignTraces(a, { ...a, segment: 2 }), /segment/);
  assert.throws(() => alignTraces({ ...a, origin: 0.5 }, a), /marker/);
  assert.throws(() => alignTraces(a, { ...a, origin: NaN }), /marker/);
  assert.throws(() => alignTraces(probe([1e20]), a), /distinct/);
});

test("compare periods across clock origins without resampling the traces", () => {
  const a = createPendulumRun();
  const b = createPendulumRun();
  b.samples.rotation = b.samples.rotation.map(s => ({ ...s, t: 300 + s.t * 1.5 }));
  const before = JSON.stringify(b);
  const comparison = comparePeriods(pick(a), pick(b));
  assert.ok(Math.abs(comparison.changePercent - 50) < 1e-8);
  assert.ok(Math.abs(comparison.differenceSeconds - 0.6) < 1e-8);
  assert.ok(comparison.trial.origin > 300);
  assert.equal(JSON.stringify(b), before);
});

test("reject unmeasurable segments and mixed units", () => {
  const a = createPendulumRun();
  const b = createPendulumRun();
  b.channels.rotation.unit = "deg/s";
  assert.throws(() => comparePeriods(pick(a), pick(b)), /same quantity and unit/);
  assert.throws(() => comparePeriods(pick(a), { ...pick(a), segment: 4 }), /crossings/);
});
