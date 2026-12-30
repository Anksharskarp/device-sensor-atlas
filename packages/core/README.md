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

## Correct a reading

Keep the original recording for comparison. For a constant 60 W load over two seconds, correcting the middle reading from 90 W to 60 W brings the area from 150 J to 120 J.

```js
import { createInstrument, editRun, integrateInterval } from "@anksharskarp/sensor-atlas-core";

const meter = createInstrument({ channels: { load: { quantity: "power", unit: "W", clock: "meter" } } });
meter.start("Bench load");
meter.writeBatch("load", [60, 90, 60].map((value, t) => ({ t, value })));
const raw = meter.stop();
const fixed = editRun(raw, "load", {
  kind: "replace", at: raw.samples.load[1], sample: { t: 1, value: 60 },
});
const joules = run => integrateInterval(run.samples.load, 0, 0, 2, { interpolation: "linear" }).area;
console.log(joules(raw), joules(fixed)); // 150 120
meter.dispose();
```

`editRun` returns a new v1 run. Use readings from the current run for `at`, `a` and `b`. The original and other channels stay unchanged, including any separately recorded magnitudes. Editing the trigger channel clears its trigger in the copy.

| Edit | Effect on the chosen channel |
| --- | --- |
| `{ kind: "replace", at, sample: { t, value } }` | Keep the corrected time between its neighbors. |
| `{ kind: "insert", segment, sample: { t, value } }` | Insert at an unused time in an existing segment. |
| `{ kind: "trim", a, b }` | Keep only the inclusive interval in one segment. |
| `{ kind: "exclude", a, b }` | Omit the interval. An interior cut starts a new segment so integration cannot bridge the gap. Later segment numbers can shift. |
| `{ kind: "calibrate", gain, offset }` | Apply `value * gain + offset` across all segments, in the same unit. |

## Read a meter spreadsheet

A meter draws 60 W for 30 seconds, restarts its clock and records a minute at the same load. Integrate each segment separately.

```js
import { integrateInterval, parseChannelCsv } from "@anksharskarp/sensor-atlas-core";

const readings = parseChannelCsv(`segment,time_s,value
0,0,60
0,30,60
1,0,60
1,60,60`);
const wh = (segment, end) =>
  integrateInterval(readings, segment, 0, end, { interpolation: "previous" }).area / 3600;
console.log(wh(0, 30), wh(1, 60)); // 0.5 1
```

`parseChannelCsv(channelCsv(run, key))` returns the channel’s readings. Use `time_s,value` for one continuous segment. Within a segment, times must increase. Blank lines are ignored. A missing cell or invalid number stops the import at that line. For individual fields, `parseDecimal(text)` accepts decimal and scientific notation and returns `NaN` on invalid input or overflow. Keep the session JSON for channel metadata and triggers.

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
