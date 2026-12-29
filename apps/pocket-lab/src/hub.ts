import { createInstrument, type Axis, type Channel, type Instrument } from "@anksharskarp/sensor-atlas-core";
import type { Gyroscope, GyroscopeMeasurement } from "expo-sensors";

export const sensors = {
  acceleration: { label: "Accelerometer", unit: "g", quantity: "acceleration" },
  rotation: { label: "Gyroscope", unit: "rad/s", quantity: "angularVelocity" },
  field: { label: "Magnetometer", unit: "µT", quantity: "magneticField" },
};
export type Source = keyof typeof sensors;
export const sources = Object.keys(sensors) as Source[];
const axes: Axis[] = ["x", "y", "z"];
type Sensor = Pick<typeof Gyroscope, "isAvailableAsync" | "requestPermissionsAsync" | "setUpdateInterval" | "addListener">;

export function createHub(selected: readonly Source[]) {
  const channels: Record<string, Channel> = {};
  for (const key of selected) {
    const { unit, quantity } = sensors[key];
    const channel = { unit, quantity, clock: key, timestampKind: "source" as const };
    channels[key] = { ...channel, quantity: quantity + "Magnitude" };
    for (const axis of axes) channels[key + "." + axis] = { ...channel, axis };
  }
  return createInstrument({ channels });
}

function gap(lab: Instrument, key: Source) {
  lab.gap(key);
  for (const axis of axes) lab.gap(key + "." + axis);
}

export function writeVector(lab: Instrument, key: Source, sample: GyroscopeMeasurement) {
  const { timestamp: t, x, y, z } = sample;
  const value = Math.hypot(x, y, z);
  if (!Number.isFinite(t) || !Number.isFinite(value) || !axes.every(axis => Number.isFinite(sample[axis]))) {
    gap(lab, key);
    return false;
  }
  const accepted = lab.write(key, { t, value });
  for (const axis of axes) lab.write(key + "." + axis, { t, value: sample[axis] });
  return accepted;
}

export function connectHub(lab: Instrument, devices: Record<Source, Sensor>,
  report: (key: Source, status: string) => void) {
  let closed = false;
  const subscriptions = new Map<Source, { remove(): void }>();
  // Request permissions serially so two prompts never compete.
  async function connect() {
    for (const key of sources) {
      if (closed || !lab.channels[key]) continue;
      const sensor = devices[key];
      try {
        const available = await sensor.isAvailableAsync();
        if (closed) return;
        if (!available) { report(key, "Unavailable"); continue; }
        const permission = await sensor.requestPermissionsAsync();
        if (closed) return;
        if (!permission.granted) { report(key, "Permission denied"); continue; }
        sensor.setUpdateInterval(20);
        let live = false;
        report(key, "Waiting for data");
        subscriptions.set(key, sensor.addListener(sample => {
          if (closed) return;
          if (writeVector(lab, key, sample) && !live) {
            live = true;
            report(key, "Live");
          }
        }));
      } catch (error) {
        if (!closed) report(key, String(error));
      }
    }
  }
  void connect();
  return () => {
    if (closed) return;
    closed = true;
    for (const [key, subscription] of subscriptions) {
      subscription.remove();
      gap(lab, key);
    }
    if (lab.collecting) lab.stop();
  };
}
