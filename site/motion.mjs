import { createHub, sources, writeVector } from '../apps/pocket-lab/src/hub.ts';
import { pose, cycle, sampleRate } from './assets/motion.js';

export function motionRun() {
  const hub = createHub(sources);
  hub.start('Phone roll model');
  for (let i = 0; i <= 2 * cycle * sampleRate; i++) {
    const timestamp = i / sampleRate;
    const frame = pose(timestamp);
    for (const key of sources) writeVector(hub, key, { timestamp, ...frame[key] });
  }
  return hub.stop();
}
