import { measurePeriod } from "./oscillation.js";
import type { Run } from "./types.js";

export interface RunSelection {
  run: Run;
  channel: string;
  segment: number;
}

export interface TraceSelection extends RunSelection {
  /** An acquired timestamp in this segment. Defaults to the first reading. */
  origin?: number;
}

function select({ run, channel, segment, origin }: TraceSelection) {
  if (!Object.hasOwn(run.channels, channel)) throw new Error("Unknown channel: " + channel);
  const readings = run.samples[channel].filter(s => s.segment === segment);
  if (!readings.length) throw new Error("Choose a segment with samples.");
  const time = origin === undefined ? readings[0].t : origin;
  if (!readings.some(s => s.t === time)) throw new Error("Choose a marker in the selected segment.");
  return { channel: run.channels[channel], readings, time };
}

/** Put a copy of the trial segment on the reference time axis without resampling. */
export function alignTraces(reference: TraceSelection, trial: TraceSelection) {
  const a = select(reference);
  const b = select(trial);
  if (a.channel.quantity !== b.channel.quantity || a.channel.unit !== b.channel.unit) {
    throw new Error("Choose the same quantity and unit.");
  }
  if (a.channel.clock !== b.channel.clock || (a.channel.timestampKind ?? "source") !== (b.channel.timestampKind ?? "source")) {
    throw new Error("Choose a matching clock and timestamp kind.");
  }
  let previous = -Infinity;
  const aligned = b.readings.map(sample => {
    const t = a.time === b.time ? sample.t : a.time + (sample.t - b.time);
    if (!Number.isFinite(t) || t <= previous) throw new RangeError("Cannot preserve distinct sample times on this clock.");
    previous = t;
    return { ...sample, t, sourceTime: sample.t };
  });
  return { reference: a.readings, trial: aligned, referenceTime: a.time, trialTime: b.time };
}

/** Align the first measured rising crossing of each trace. Source times stay intact. */
export function comparePeriods(reference: RunSelection, trial: RunSelection) {
  function inspect({ run, channel, segment }: RunSelection) {
    if (!Object.hasOwn(run.channels, channel)) throw new Error("Unknown channel: " + channel);
    const measurement = measurePeriod(run.samples[channel], { segment });
    if (!measurement) throw new Error(run.name + " needs at least three rising crossings in one segment");
    return { channel: run.channels[channel], measurement, origin: measurement.crossings[0] };
  }
  const a = inspect(reference);
  const b = inspect(trial);
  if (a.channel.quantity !== b.channel.quantity || a.channel.unit !== b.channel.unit) {
    throw new Error("Choose channels with the same quantity and unit");
  }
  const differenceSeconds = b.measurement.periodSeconds - a.measurement.periodSeconds;
  return {
    reference: a, trial: b, differenceSeconds,
    changePercent: differenceSeconds / a.measurement.periodSeconds * 100,
  };
}
