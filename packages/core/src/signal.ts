import type { Run } from "./types.js";

export const signalShapes = ["sine", "square", "triangle"] as const;
export type SignalShape = typeof signalShapes[number];

/** A 12-second voltage source at 200 Hz. Amplitude is the peak excursion from the offset. */
export function createSignalRun({
  shape = "sine", frequency = 1, amplitude = 2, offset = 0,
}: { shape?: SignalShape; frequency?: number; amplitude?: number; offset?: number } = {}): Run<"voltage"> {
  if (!signalShapes.includes(shape)) throw new RangeError("Choose sine, square or triangle");
  if (!(frequency >= 0.25 && frequency <= 10 && Number.isFinite(frequency))) throw new RangeError("Use 0.25 to 10 Hz");
  if (!(amplitude > 0 && Number.isFinite(amplitude) && Number.isFinite(offset) && Number.isFinite(Math.abs(offset) + amplitude))) {
    throw new RangeError("Use a positive amplitude and a finite voltage range");
  }
  const rate = 200;
  const voltage = Array.from({ length: 12 * rate + 1 }, (_, i) => {
    const phase = (i * frequency / rate) % 1;
    const wave = shape === "sine" ? Math.sin(2 * Math.PI * phase) :
      shape === "square" ? (phase < 0.5 ? 1 : -1) : 1 - 4 * Math.abs((phase + 0.25) % 1 - 0.5);
    return { t: i / rate, value: offset + amplitude * wave, segment: 0 };
  });
  return {
    version: 1, name: `${frequency} Hz ${shape} · ±${amplitude} V · offset ${offset} V`,
    channels: { voltage: { quantity: "voltage", unit: "V", clock: "model" } },
    samples: { voltage },
  };
}
