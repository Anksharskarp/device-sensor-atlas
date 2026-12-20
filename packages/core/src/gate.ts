import type { Reading } from "./types.js";

export interface GateOptions {
  segment: number;
  level: number;
  /** A high pulse starts on a rising crossing. A low pulse starts on a falling crossing. */
  polarity?: "high" | "low";
}

export interface Pulse {
  enter: number;
  exit: number;
  durationSeconds: number;
}

/** Find complete pulses on one source clock. Equality belongs to the active side. */
export function measurePulses(readings: readonly Reading[], { segment, level, polarity = "high" }: GateOptions): Pulse[] {
  if (!Number.isSafeInteger(segment) || segment < 0 || !Number.isFinite(level)
    || (polarity !== "high" && polarity !== "low")) throw new RangeError("Invalid gate settings");

  const active = (value: number) => polarity === "high" ? value >= level : value <= level;
  const pulses: Pulse[] = [];
  let previous: Reading | undefined;
  let enter: number | undefined;
  for (const sample of readings) {
    if (sample.segment !== segment) {
      previous = undefined;
      enter = undefined;
      continue;
    }
    if (!Number.isFinite(sample.t) || !Number.isFinite(sample.value) || (previous && sample.t <= previous.t)) {
      throw new RangeError("Gate readings must be finite and increase in time");
    }
    if (previous && active(previous.value) !== active(sample.value)) {
      const fraction = (level - previous.value) / (sample.value - previous.value);
      const time = previous.t + fraction * (sample.t - previous.t);
      if (active(sample.value)) enter = time;
      else {
        if (enter !== undefined && time > enter) pulses.push({ enter, exit: time, durationSeconds: time - enter });
        enter = undefined;
      }
    }
    previous = sample;
  }
  return pulses;
}
