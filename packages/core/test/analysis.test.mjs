import assert from "node:assert/strict";
import test from "node:test";
import { analyzeInterval } from "@anksharskarp/sensor-atlas-core";

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < Math.abs(expected) * 1e-12, `${actual} differs from ${expected}`);
}

test("fit the selected samples on uneven source times within one segment", () => {
  const readings = [
    { t: 0, value: 1, segment: 0 }, { t: 1, value: 7, segment: 0 }, { t: 4, value: 1, segment: 0 },
    { t: 5, value: 100, segment: 0 }, { t: 0, value: 100, segment: 1 },
  ];
  const { standardDeviation, rms, fit } = analyzeInterval(readings, 0, 4, 0);
  close(standardDeviation, Math.sqrt(12));
  close(rms, Math.sqrt(17));
  close(fit.slope, -6 / 13);
  close(fit.intercept, 49 / 13);
  close(fit.rSquared, 1 / 13);
});

test("preserve a small change in both time and value on large baselines", () => {
  const start = 2 ** 40;
  const readings = [0, 1, 3].map(i => ({ t: start + i / 4096, value: -start + i / 2048, segment: 0 }));
  const { fit } = analyzeInterval(readings, 0, start, start + 1);
  close(fit.slope, 2);
  close(fit.intercept, -3 * start);
  close(fit.rSquared, 1);
});

test("distinguish a constant channel, one sample and no coverage", () => {
  const readings = [1, 2, 3].map(t => ({ t, value: -4, segment: 0 }));
  assert.deepEqual(analyzeInterval(readings, 0, 1, 3), {
    standardDeviation: 0, rms: 4, fit: { slope: 0, intercept: -4, rSquared: null },
  });
  assert.deepEqual(analyzeInterval(readings, 0, 2, 2), { standardDeviation: null, rms: 4, fit: null });
  assert.equal(analyzeInterval(readings, 0, 2.1, 2.9), null);
  assert.throws(() => analyzeInterval(readings, 0, NaN, 2), RangeError);
});

test("a finite measurement survives squaring very large and very small values", () => {
  for (const magnitude of [1e200, 1e-200]) {
    const readings = [-1, 0, 1].map((k, t) => ({ t, value: k * magnitude, segment: 0 }));
    const { standardDeviation, rms, fit } = analyzeInterval(readings, 0, 0, 2);
    close(standardDeviation, magnitude);
    close(rms, magnitude * Math.sqrt(2 / 3));
    close(fit.slope, magnitude);
    close(fit.intercept, -magnitude);
    close(fit.rSquared, 1);
  }
});

test("omit unrepresentable results without losing the RMS", () => {
  const readings = [Number.MAX_VALUE, -Number.MAX_VALUE].map((value, t) => ({ t, value, segment: 0 }));
  assert.deepEqual(analyzeInterval(readings, 0, 0, 1), {
    standardDeviation: null, rms: Number.MAX_VALUE, fit: null,
  });
});
