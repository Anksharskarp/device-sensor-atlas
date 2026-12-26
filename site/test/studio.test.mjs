import { test } from 'node:test';
import assert from 'node:assert/strict';
import { measurePeriod, parseRun } from '@anksharskarp/sensor-atlas-core';
import { swing, defaults, overlay, nearestIndex } from '../assets/experiment.js';

test('the pendulum starts at rest and approaches the small-angle period', () => {
  const length = 0.6;
  const run = parseRun(JSON.stringify(swing({ length, degrees: 1, damping: 0 })));
  const { angle, rotation } = run.samples;
  assert.equal(angle[0].value, 1);
  assert.equal(rotation[0].value, 0);
  assert.equal(angle.at(-1).t, 12);
  assert.deepEqual(angle.map(s => s.t), rotation.map(s => s.t));
  const result = measurePeriod(rotation, { segment: 0 });
  assert.ok(Math.abs(result.periodSeconds - 2 * Math.PI * Math.sqrt(length / 9.81)) < 0.0001);
  const damped = swing(defaults).samples.angle;
  assert.ok(Math.max(...damped.slice(-100).map(s => Math.abs(s.value))) < defaults.degrees / 2);
});

test('a cursor snaps to an acquired sample, preferring the earlier time in a tie', () => {
  const trace = [12, 14, 21].map(t => ({ t }));
  assert.deepEqual([0, 13, 13.1, 17, 21, 31].map(t => nearestIndex(trace, t)), [0, 0, 1, 1, 2, 2]);
});

test('relative alignment preserves source times, checks clocks and units and isolates a segment', () => {
  const channel = { quantity: 'voltage', unit: 'V', clock: 'probe' };
  const points = [{ t: 12, segment: 1, value: 4 }, { t: 14, segment: 1, value: 2 }, { t: 0, segment: 2, value: 1 }];
  const trial = { channel, points, segment: 1, origin: 14 };
  const ref = { channel, origin: 20 };
  assert.deepEqual(overlay(ref, trial).map(s => s.t), [18, 20]);
  assert.equal(points[0].t, 12);
  assert.throws(() => overlay(ref, { ...trial, channel: { ...channel, unit: 'kV' } }), /unit/);
  assert.throws(() => overlay(ref, { ...trial, channel: { ...channel, clock: 'phone' } }), /clock/);
  assert.throws(() => overlay(ref, { ...trial, origin: 0 }), /marker/);
});
