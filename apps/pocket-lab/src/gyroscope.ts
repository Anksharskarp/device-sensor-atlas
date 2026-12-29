import type { Instrument } from "@anksharskarp/sensor-atlas-core";
import type { Gyroscope } from "expo-sensors";

export const axes = ["x", "y", "z"] as const;
export type Axis = typeof axes[number];

type Sensor = Pick<typeof Gyroscope, "isAvailableAsync" | "requestPermissionsAsync" | "setUpdateInterval" | "addListener">;

export function connectGyroscope(sensor: Sensor, lab: Instrument<Axis>, onError: (message: string) => void, onReady?: () => void) {
  let closed = false;
  let live = false;
  let subscription: { remove(): void } | undefined;

  async function connect() {
    const available = await sensor.isAvailableAsync();
    if (closed) return;
    if (!available) throw new Error("This device has no gyroscope.");
    const permission = await sensor.requestPermissionsAsync();
    if (closed) return;
    if (!permission.granted) throw new Error("Motion permission is required to use the gyroscope.");
    sensor.setUpdateInterval(20);
    subscription = sensor.addListener(sample => {
      if (closed) return;
      if (!Number.isFinite(sample.timestamp) || !axes.every(axis => Number.isFinite(sample[axis]))) {
        if (live) for (const axis of axes) lab.gap(axis);
        live = false;
        return;
      }
      for (const axis of axes) lab.write(axis, { t: sample.timestamp, value: sample[axis] });
      if (!live) onReady?.();
      live = true;
    });
  }
  void connect().catch(error => {
    if (!closed) onError(error instanceof Error ? error.message : String(error));
  });

  return () => {
    if (closed) return;
    closed = true;
    subscription?.remove();
    if (live) for (const axis of axes) lab.gap(axis);
  };
}
