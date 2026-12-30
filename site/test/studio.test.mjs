import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nearestIndex, observePlayback, timeAxis } from '../assets/experiment.js';
import { components, projection, transition } from '../assets/gyroscope.js';
import { motionRun } from '../../apps/pocket-lab/src/motionRun.js';
import { signals, valueAt } from '../assets/motion.js';
import { showcase } from '../showcase.mjs';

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

test('the phone demo draws a point for each selectable reading, including the last one', () => {
  const traces = [...showcase().matchAll(/<polyline points="([^"]+)"/g)];
  const run = motionRun();
  assert.equal(traces.length, signals.length);
  for (const [i, { key }] of signals.entries()) {
    const points = traces[i][1].split(' ').map(pair => pair.split(',').map(Number));
    const values = run.samples[key].map(s => s.value);
    assert.equal(points.length, values.length);
    const low = Math.min(...values), high = Math.max(...values);
    for (const [index, [x, y]] of points.entries()) {
      assert.equal(x, index / 5);
      assert.ok(Math.abs((29 - y) / 26 - (values[index] - low) / (high - low)) < .002);
    }
  }
});

test('playback stays active until both the model and its controls scroll away', t => {
  let notify, active;
  const watched = new Set();
  globalThis.IntersectionObserver = class {
    constructor(callback) { notify = callback; }
    observe(target) { watched.add(target); }
  };
  t.after(() => { delete globalThis.IntersectionObserver; });
  observePlayback('model', 'controls', value => { active = value; });
  assert.deepEqual(watched, new Set(['model', 'controls']));
  notify([{ target: 'model', isIntersecting: true }, { target: 'controls', isIntersecting: true }]);
  notify([{ target: 'model', isIntersecting: false }]);
  assert.equal(active, true);
  notify([{ target: 'controls', isIntersecting: false }]);
  assert.equal(active, false);
  notify([{ target: 'controls', isIntersecting: true }]);
  assert.equal(active, true);
  notify([{ target: 'controls', isIntersecting: false }, { target: 'model', isIntersecting: true }]);
  assert.equal(active, true);
});

test('a cursor snaps to an acquired sample, preferring the earlier time in a tie', () => {
  const trace = [12, 14, 21].map(t => ({ t }));
  assert.deepEqual([0, 13, 13.1, 17, 21, 31].map(t => nearestIndex(trace, t)), [0, 0, 1, 1, 2, 2]);
});

test('a drag follows source time on an uneven trace, including the plot margins', () => {
  const trace = [20, 20.1, 20.2, 28, 30].map(t => ({ t }));
  const axis = timeAxis(20, 30, 800, 4);
  assert.equal(axis.x(20), 4);
  assert.equal(axis.x(30), 796);
  assert.equal(axis.time(400), 25);
  assert.deepEqual([0, 400, 800].map(x => nearestIndex(trace, axis.time(x))), [0, 3, 4]);
  for (const { t } of trace) assert.equal(axis.time(axis.x(t)), t);
  const single = timeAxis(2, 2, 800, 4);
  assert.equal(single.x(2), 400);
  assert.equal(single.time(720), 2);
});

test('the gyroscope separates between the two sections and arrives whole at the probe links', () => {
  assert.deepEqual(transition(0), { travel: 0, spread: 0 });
  assert.deepEqual(transition(.2), transition(0));
  assert.deepEqual(transition(.6), { travel: .5, spread: 1 });
  assert.deepEqual(transition(1), { travel: 1, spread: 0 });
  for (let i = 1; i <= 100; i++) {
    const { travel, spread } = transition(i / 100);
    assert.ok(travel >= transition((i - 1) / 100).travel);
    assert.ok(spread >= 0 && spread <= 1);
  }
});

test('separated part bounds fit in order and each close-up isolates its part', () => {
  for (const [width, height] of [[280, 370], [350, 650], [680, 210], [1320, 660]]) {
    const vertical = height > width;
    const layout = { spread: 1, vertical };
    const axis = vertical ? height : width;
    let edge = 0;
    const parts = projection(width, height, layout);
    for (const [i, { x, y, scale }] of parts.entries()) {
      const center = (1 + (vertical ? -y : x)) * axis / 2;
      const radius = scale * components[i].radius;
      assert.ok(center - radius > edge);
      edge = center + radius;
      assert.ok(edge < axis);

      const close = projection(width, height, { ...layout, selected: i, focus: 1 });
      assert.equal(Math.hypot(close[i].x, close[i].y), 0);
      const fraction = close[i].scale * components[i].radius * 2 / Math.min(width, height);
      assert.ok(fraction > .8 && fraction < .9);
      for (const [j, part] of close.entries()) {
        if (i === j) continue;
        const distance = Math.abs(vertical ? part.y : part.x) * axis / 2;
        assert.ok(distance - part.scale * components[j].radius > axis / 2);
      }
    }
  }
});
