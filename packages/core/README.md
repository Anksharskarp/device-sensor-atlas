# @anksharskarp/sensor-atlas-core

Record and analyze sensor data in Node.js or React Native. Core has no runtime dependencies.

```sh
npm install @anksharskarp/sensor-atlas-core@alpha
```

## Time a pulse

Feed the recorder timestamps in seconds and values in the channel’s unit. Here a voltage probe crosses 2 V at 11 s and 15 s.

```js
import { createInstrument, measurePulses } from "@anksharskarp/sensor-atlas-core";

const lab = createInstrument({
  channels: { light: { quantity: "voltage", unit: "V", clock: "probe" } },
});
lab.start("Light gate");
lab.writeBatch("light", [
  { t: 10, value: 0 }, { t: 12, value: 4 },
  { t: 13, value: 4 }, { t: 17, value: 0 },
]);
const run = lab.stop();
const [pulse] = measurePulses(run.samples.light, { segment: 0, level: 2 });
console.log(pulse.durationSeconds); // 4
lab.dispose();
```

Call `lab.gap("light")` when the probe disconnects or its clock resets. A pulse needs both crossings in one segment.

## Align two recordings

Pick the same event in two traces. Here the rising steps occur at 0.5 s and 1 s.

```js
import { alignTraces, createSignalRun } from "@anksharskarp/sensor-atlas-core";

const select = frequency => ({
  run: createSignalRun({ shape: "square", frequency }),
  channel: "voltage", segment: 0, origin: 1 / frequency,
});
const { reference, trial } = alignTraces(select(2), select(1));
console.log(reference[100].t, trial[200].t, trial[200].sourceTime); // 0.5 0.5 1
```

Use an acquired timestamp for each origin or omit it to align the first readings. The channels must match in quantity, unit, clock and timestamp kind. Plot both segments against `t`. Each trial point keeps its original `sourceTime` in seconds. Sample intervals and both input runs stay intact.

## More measurements

- Time oscillations with `measurePeriod` and compare two runs with `comparePeriods`.
- Measure tilt from two stationary accelerometer positions with `measureTilt`.
- Integrate unevenly spaced readings with `integrateInterval`. Choose linear interpolation or hold the previous value.
- Generate a voltage with `createSignalRun({ shape: "square", frequency: 2, amplitude: 2, offset: 0 })`. The first rising step is at 0.5 s. The available shapes are sine, square and triangle. Frequency is in Hz and peak amplitude and offset are in V.
- Model a swing with `createDampedPendulumRun({ length: 0.8, degrees: 25, damping: 0.14 })`. The model accepts lengths from 0.25 to 1.2 m, release angles from −45° to 45° and damping from 0 to 0.5 s⁻¹. It returns 12 seconds of angle (°) and angular velocity (rad/s) at 50 Hz.
- `analyzeInterval(readings, segment, a, b)` returns the sample standard deviation, root mean square and a linear fit against source seconds. Both endpoints count. The fit weights each reading equally. A single sample has no fit or sample deviation. A constant signal has no R².
- Save and reopen recordings with `serializeRun` and `parseRun`. Export one channel with `channelCsv`.

For a WebSocket probe, import `bindSocket` from `@anksharskarp/sensor-atlas-core/websocket`. Send a reading such as `{"t":1,"value":3.6}`, a batch of readings or a custom frame with a decoder.

A rejected frame ends the current segment. Use `onInvalid` to count or report bad frames. The adapter already marks the gap so triggers and measurements stop at the interruption.

[Connect a probe](https://anksharskarp.github.io/device-sensor-atlas/docs/integration/) · [Inspect a recording](https://anksharskarp.github.io/device-sensor-atlas/workbench/inspect/)
