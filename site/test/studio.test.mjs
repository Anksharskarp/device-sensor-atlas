import { test } from 'node:test';
import assert from 'node:assert/strict';
import { overlay, nearestIndex } from '../assets/experiment.js';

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
