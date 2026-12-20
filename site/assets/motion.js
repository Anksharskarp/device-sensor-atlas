// A rigid phone rolls about its long axis. Gravity and the external field stay fixed.
export const cycle = 6;
export const sampleRate = 50;
export const signals = [
  { key: 'rotation.y', label: 'Gyroscope', unit: 'rad/s', digits: 2 },
  { key: 'acceleration.x', label: 'Accelerometer', unit: 'g', digits: 2 },
  { key: 'field.z', label: 'Magnetometer', unit: 'µT', digits: 1 },
];

export function pose(time) {
  const omega = 2 * Math.PI / cycle;
  const angle = 0.36 * Math.sin(omega * time);
  const x = Math.sin(angle);
  const z = Math.cos(angle);
  return {
    angle,
    acceleration: { x: -x, y: 0, z },
    rotation: { x: 0, y: 0.36 * omega * Math.cos(omega * time), z: 0 },
    field: { x: 30 * z - 40 * x, y: 0, z: 40 * z + 30 * x },
  };
}

export function valueAt(key, time) {
  const [source, axis] = key.split('.');
  return pose(time)[source][axis];
}
