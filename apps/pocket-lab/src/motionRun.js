import { createHub, sources } from './hub.ts';
import { pose, duration, sampleRate } from './instruments/motion.js';

export function motionRun() {
  const hub = createHub(sources);
  const channels = Object.entries(hub.channels);
  const reference = pose(0);
  hub.start('Phone roll model');
  for (let i = 0; i <= duration * sampleRate; i++) {
    const t = i / sampleRate;
    const frame = pose(t);
    for (const [key, { clock, axis }] of channels) {
      // Rotation preserves the lengths of the two fixed vectors exactly.
      const { x, y, z } = clock === 'rotation' ? frame[clock] : reference[clock];
      const value = axis ? frame[clock][axis] : Math.hypot(x, y, z);
      hub.write(key, { t, value });
    }
  }
  const run = hub.stop();
  if (!run) throw new Error("Phone model produced no samples");
  return run;
}
