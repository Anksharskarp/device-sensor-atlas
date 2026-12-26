import { bench } from './apparatus.js';

export const defaults = { length: 0.8, degrees: 25, damping: 0.14 };
const rate = 50;
const duration = 12;

export function swing({ length, degrees, damping }) {
  const rad = Math.PI / 180;
  const angle = [], rotation = [];
  const acceleration = (a, v) => -bench.gravity / length * Math.sin(a) - damping * v;
  let a = degrees * rad, v = 0;
  for (let i = 0; i <= rate * duration; i++) {
    const t = i / rate;
    angle.push({ t, value: a / rad, segment: 0 });
    rotation.push({ t, value: v, segment: 0 });
    // Fourth-order Runge–Kutta integration of the damped pendulum from rest.
    const dt = 1 / rate;
    const a1 = acceleration(a, v);
    const v2 = v + dt * a1 / 2;
    const a2 = acceleration(a + dt * v / 2, v2);
    const v3 = v + dt * a2 / 2;
    const a3 = acceleration(a + dt * v2 / 2, v3);
    const v4 = v + dt * a3;
    const a4 = acceleration(a + dt * v3, v4);
    a += dt * (v + 2 * v2 + 2 * v3 + v4) / 6;
    v += dt * (a1 + 2 * a2 + 2 * a3 + a4) / 6;
  }
  return {
    version: 1, name: 'Pendulum motion',
    channels: {
      angle: { quantity: 'angle', unit: '°', clock: 'model' },
      rotation: { quantity: 'angularVelocity', unit: 'rad/s', clock: 'model', axis: 'z' },
    },
    samples: { angle, rotation },
  };
}

export function nearestIndex(trace, time) {
  let lo = 0, hi = trace.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (trace[mid].t < time) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 && time - trace[lo - 1].t <= trace[lo].t - time ? lo - 1 : lo;
}

export function overlay(reference, trial) {
  const a = reference.channel, b = trial.channel;
  if (a.quantity !== b.quantity || a.unit !== b.unit) throw new Error('Choose the same quantity and unit.');
  if (a.clock !== b.clock || (a.timestampKind ?? 'source') !== (b.timestampKind ?? 'source')) {
    throw new Error('Choose a matching clock and timestamp kind.');
  }
  const segment = trial.points.filter(s => s.segment === trial.segment);
  if (!segment.some(s => s.t === trial.origin)) throw new Error('Choose a marker in the selected segment.');
  return segment.map(s => ({ ...s, t: reference.origin + (s.t - trial.origin) }));
}
