import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lensPoints } from '../assets/lens.js';

test('the lens keeps the selected dot centered and preserves unequal sample intervals', () => {
  const trace = [{ t: 4, value: 3 }, { t: 5, value: 0 }, { t: 9, value: 2 }];
  assert.deepEqual(lensPoints(trace, 1), [[-20, 0], [0, 36], [80, 12]]);
  assert.deepEqual(lensPoints([trace[0]], 0), [[0, 18]]);
});

test('the lens only scales the eight neighbors on each side of the reading', () => {
  const trace = Array.from({ length: 19 }, (_, t) => ({ t, value: t === 0 || t === 18 ? 1 : 0 }));
  const dots = lensPoints(trace, 9);
  assert.equal(dots.length, 17);
  assert.deepEqual(dots[0], [-80, 18]);
  assert.deepEqual(dots.at(-1), [80, 18]);
});
