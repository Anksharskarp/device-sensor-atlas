import { createHub, sources } from '../apps/pocket-lab/src/hub.ts';
import { pose, cycle, sampleRate } from './assets/motion.js';

export function motionRun() {
  const hub = createHub(sources);
  const channels = Object.entries(hub.channels);
  const reference = pose(0);
  hub.start('Phone roll model');
  for (let i = 0; i <= 2 * cycle * sampleRate; i++) {
    const t = i / sampleRate;
    const frame = pose(t);
    for (const [key, { clock, axis }] of channels) {
      // Rotation preserves the lengths of the two fixed vectors exactly.
      const { x, y, z } = clock === 'rotation' ? frame[clock] : reference[clock];
      const value = axis ? frame[clock][axis] : Math.hypot(x, y, z);
      hub.write(key, { t, value });
    }
  }
  return hub.stop();
}
