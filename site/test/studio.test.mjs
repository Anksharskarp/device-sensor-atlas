import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nearestIndex } from '../assets/experiment.js';
import { motionRun } from '../motion.mjs';
import { signals, valueAt } from '../assets/motion.js';

test('the tour and inspector agree at each sample of the phone roll', () => {
  const run = motionRun();
  for (const { key, unit } of signals) {
    assert.equal(run.channels[key].unit, unit);
    const trace = run.samples[key];
    assert.equal(trace.length, 601);
    for (let i = 0; i <= 600; i++) {
      const t = i / 50;
      const sample = trace[nearestIndex(trace, t)];
      assert.equal(sample.t, t);
      assert.equal(sample.value, valueAt(key, t));
    }
  }
  const [a, b] = run.samples['rotation.y'];
  assert.notEqual(a.value, b.value);
  assert.equal(a.value.toFixed(3), b.value.toFixed(3));
});

test('a cursor snaps to an acquired sample, preferring the earlier time in a tie', () => {
  const trace = [12, 14, 21].map(t => ({ t }));
  assert.deepEqual([0, 13, 13.1, 17, 21, 31].map(t => nearestIndex(trace, t)), [0, 0, 1, 1, 2, 2]);
});
