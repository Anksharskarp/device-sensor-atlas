import type { Reading, Run } from "./types.js";

const rate = 50;

/** A synthetic 50 Hz run with positive peaks 1.2 seconds apart. */
export function createPendulumRun(): Run<"rotation"> {
  const period = 1.2;
  const samples = Array.from({ length: 10 * period * rate + 1 }, (_, i) => {
    const t = i / rate;
    return { t, value: 2 * Math.cos(2 * Math.PI * t / period), segment: 0 };
  });
  return {
    version: 1,
    name: "Pendulum model",
    channels: { rotation: { quantity: "angularVelocity", unit: "rad/s", axis: "z", clock: "model" } },
    samples: { rotation: samples },
  };
}

export const pendulumDefaults = Object.freeze({ length: 0.8, degrees: 25, damping: 0.14 });

/** Release from rest. Length in metres, damping in inverse seconds. Sample both channels at 50 Hz for 12 s. */
export function createDampedPendulumRun({
  length = pendulumDefaults.length,
  degrees = pendulumDefaults.degrees,
  damping = pendulumDefaults.damping,
}: { length?: number; degrees?: number; damping?: number } = {}): Run<"angle" | "rotation"> {
  if (!Number.isFinite(length) || length < 0.25 || length > 1.2) throw new RangeError("Length must be 0.25 to 1.2 m");
  if (!Number.isFinite(degrees) || Math.abs(degrees) > 45) throw new RangeError("Release angle must be −45° to 45°");
  if (!Number.isFinite(damping) || damping < 0 || damping > 0.5) throw new RangeError("Damping must be 0 to 0.5 per second");
  const duration = 12;
  const rad = Math.PI / 180;
  const angle: Reading[] = [], rotation: Reading[] = [];
  const acceleration = (a: number, v: number) => -9.81 / length * Math.sin(a) - damping * v;
  let a = degrees * rad, v = 0;
  for (let i = 0; i <= rate * duration; i++) {
    const t = i / rate;
    angle.push({ t, value: i === 0 ? degrees : a / rad, segment: 0 });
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
    version: 1, name: "Pendulum motion",
    channels: {
      angle: { quantity: "angle", unit: "°", clock: "model" },
      rotation: { quantity: "angularVelocity", unit: "rad/s", clock: "model", axis: "z" },
    },
    samples: { angle, rotation },
  };
}
