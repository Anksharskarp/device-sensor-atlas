import type { Reading } from "./types.js";

// Scale by a power of two so squaring stays in range without rounding the inputs.
function scale(max: number) {
  return max === 0 ? 1 : 2 ** Math.min(1023, Math.floor(Math.log2(max)));
}

/** Equal weight per acquired sample. The intercept is the fitted value at source time zero. */
export function analyzeInterval(readings: readonly Reading[], segment: number, a: number, b: number) {
  if (!Number.isFinite(a) || !Number.isFinite(b)) throw new RangeError("Invalid interval");
  const start = Math.min(a, b);
  const end = Math.max(a, b);
  const selected = (s: Reading) => s.segment === segment && s.t >= start && s.t <= end;
  let first: Reading | undefined;
  let maxTime = 0;
  let maxValue = 0;
  for (const sample of readings) {
    if (!selected(sample)) continue;
    first ??= sample;
    maxTime = Math.max(maxTime, Math.abs(sample.t));
    maxValue = Math.max(maxValue, Math.abs(sample.value));
  }
  if (!first) return null;

  // Accumulate centered sums relative to the first sample to retain small changes on a large baseline.
  const timeScale = scale(maxTime);
  const valueScale = scale(maxValue);
  const t0 = first.t / timeScale;
  const v0 = first.value / valueScale;
  let count = 0;
  let meanTime = 0;
  let meanValue = 0;
  let timeSquares = 0;
  let valueSquares = 0;
  let products = 0;
  let rawSquares = 0;
  for (const sample of readings) {
    if (!selected(sample)) continue;
    const value = sample.value / valueScale;
    const dt = sample.t / timeScale - t0 - meanTime;
    const dv = value - v0 - meanValue;
    const weight = count / (count + 1);
    timeSquares += weight * dt * dt;
    valueSquares += weight * dv * dv;
    products += weight * dt * dv;
    rawSquares += value * value;
    count++;
    meanTime += dt / count;
    meanValue += dv / count;
  }

  const rms = Math.sqrt(rawSquares / count) * valueScale;
  const deviation = count > 1 ? Math.sqrt(valueSquares / (count - 1)) * valueScale : null;
  let fit = null;
  if (timeSquares > 0) {
    const rate = products / timeSquares;
    const slope = Math.abs(rate) < 1 ? rate * valueScale / timeScale : rate / timeScale * valueScale;
    const intercept = ((v0 - rate * t0) + (meanValue - rate * meanTime)) * valueScale;
    const rSquared = valueSquares > 0 ? Math.min(1, products ** 2 / (timeSquares * valueSquares)) : null;
    if (Number.isFinite(slope) && Number.isFinite(intercept)) fit = { slope, intercept, rSquared };
  }
  return { standardDeviation: Number.isFinite(deviation) ? deviation : null, rms, fit };
}
