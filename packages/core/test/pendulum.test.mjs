import { test } from "node:test";
import assert from "node:assert/strict";
import { createDampedPendulumRun, measurePeriod, parseRun, pendulumDefaults } from "../dist/index.js";

test("the pendulum starts at rest and approaches the small-angle period", () => {
  const length = 0.6;
  const run = parseRun(JSON.stringify(createDampedPendulumRun({ length, degrees: 1, damping: 0 })));
  const { angle, rotation } = run.samples;
  assert.equal(angle[0].value, 1);
  assert.equal(rotation[0].value, 0);
  assert.equal(angle.at(-1).t, 12);
  assert.deepEqual(angle.map(s => s.t), rotation.map(s => s.t));
  const result = measurePeriod(rotation, { segment: 0 });
  assert.ok(Math.abs(result.periodSeconds - 2 * Math.PI * Math.sqrt(length / 9.81)) < 0.0001);
  const damped = createDampedPendulumRun().samples.angle;
  assert.ok(Math.max(...damped.slice(-100).map(s => Math.abs(s.value))) < pendulumDefaults.degrees / 2);
});

test("zero release stays at rest and invalid model settings fail before capture", () => {
  const { angle, rotation } = createDampedPendulumRun({ degrees: 0 }).samples;
  assert.ok(angle.every(sample => sample.value === 0));
  assert.ok(rotation.every(sample => sample.value === 0));
  for (const options of [{ length: 0 }, { length: Infinity }, { degrees: -46 }, { damping: -1 }, { damping: NaN }]) {
    assert.throws(() => createDampedPendulumRun(options), RangeError);
  }
});
