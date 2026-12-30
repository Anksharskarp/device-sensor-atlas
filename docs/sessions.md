# Recordings and measurements

A v1 run is a UTF-8 JSON object with a name, channel descriptions and a sample array per channel. Each sample retains its source time, value and segment. Channel names in the two maps must match.

```json
{
  "version": 1,
  "name": "Short pendulum",
  "channels": {
    "rotation": { "quantity": "angularVelocity", "unit": "rad/s", "clock": "phone", "axis": "z" }
  },
  "samples": {
    "rotation": [
      { "t": 9.02, "value": 0, "segment": 0 },
      { "t": 9.04, "value": 0.12, "segment": 0 },
      { "t": 0.01, "value": 0.18, "segment": 1 }
    ]
  }
}
```

The [v1 JSON Schema](../packages/core/schema/run-v1.json) ships with the core package. The reader also checks channel key equality and timestamp ordering. A [reader fixture](../packages/core/test/fixtures/reset-v1.json) includes a clock reset and an empty channel.

## Edit a saved recording

In Pocket Lab, open an active run in **Saved runs**. Choose a channel, then move A or B by tapping the graph, stepping the scale or selecting a row in **Data table**. Tap **Edit data**.

- **Point** changes the active reading. Enter a time and value and tap **Replace A** or **Replace B**. Use **Insert** for an unused time in the current segment. Excluding a single reading inside a trace leaves a gap.
- **Range** keeps only A through B in that channel or excludes the selected interval, including both endpoints. Removing an interior interval starts a new segment. Calculations stop at the cut. Segment numbers after a cut may change.
- **Calibrate** multiplies all values in that channel by the gain and adds the offset in the channel’s unit. To subtract a reference reading, choose **Zero at A** or **Zero at B**.

Apply or reset the fields before moving a cursor. Check the graph and use **Undo** or **Redo** before saving. Name the result and tap **Save copy** to open it. Only the chosen channel changes. A previously recorded magnitude stays as acquired if you edit an axis. Editing a trigger channel removes the trigger from the copy. The original stays in the library.

Try the [power meter](power.md) offline. Save the 60 W model, open the saved run and tap **Edit data**. Choose **Calibrate**, enter a gain of 2 and tap **Apply calibration**. Save the copy. With the full interval selected, energy doubles from 1.250 Wh to 2.500 Wh. Reopen the original to check the difference.

## Capture

`lab.start("Short pendulum")` begins a manual run. Pass a second argument in seconds for a timed run. `lab.stop()` returns the completed run. After a timer or sample limit ends a run, read `lab.lastRun` and `lab.endedBy`. Timers run on the foreground JavaScript event loop.

The live ring retains 4,096 readings per channel by default. The separate recording retains up to 250,000 accepted readings across all channels. Set `historySize` and `captureLimit` when creating an instrument. At the limit the run closes, and incoming samples continue to update the live ring.

## Threshold capture

```ts
lab.arm({ channel: "rotation", edge: "rising", level: 0.5, preSamples: 50, durationSeconds: 16 });
```

An armed instrument waits for consecutive accepted samples to cross the level on the selected channel. A rising edge goes from strictly below the level to at or above it. Falling uses the reverse rule. A gap clears the previous sample for this purpose.

The trigger channel retains up to `preSamples` earlier readings from its current segment, including available history before arming. Other channels begin with their next accepted reading. Prehistory counts toward the run limit. The default is 128 samples, capped by the history size and space for the crossing. The optional timer starts when the trigger fires. Read `lab.armed` to inspect the settings or call `lab.disarm()` to cancel.

Triggered runs include `trigger.channel`, `edge`, `level`, `segment` and `t`. The timestamp identifies the first acquired reading on the new side of the threshold. Manual runs use the same v1 format without a trigger field.

## Time and interruptions

Seconds may start at any finite source time. Within a segment, accepted times increase strictly. Duplicate and older readings count toward `lab.diagnostics(key).outOfOrder`. A malformed batch throws before any part is written.

Call `lab.gap(key)` on disconnect, clock reset or known packet loss. The next reading starts a new segment. A channel with no reading in its current segment has no live value. Observed frequency is the number of intervals divided by the time between the first and last reading of the current segment.

## Cursor readings

In a multi-channel recording, **All channels** shows each channel’s clock, unit and total sample count. Columns A and B show exact matches for the selected cursor times, segment number, clock and timestamp kind. A dash marks an unmatched sample. Choosing a channel resets the cursors to the ends of its first available segment.

`nearestSample(readings, segment, t)` returns the acquired sample closest to the requested time in that segment. At a tie it selects the earlier sample. Beyond either end it selects the endpoint. An empty segment returns `null`. In the [browser inspector](https://anksharskarp.github.io/device-sensor-atlas/workbench/inspect/), focus either cursor and press the left or right arrow to step through acquired readings. Each endpoint shows its source time, value and channel unit.

![Flow recording with cursor A at 2 s and 6 L/min and cursor B at 15 s and 3 L/min](images/flow-cursors.png)

`measureInterval(readings, segment, a, b)` includes both endpoints. It returns sample count, minimum, maximum, arithmetic sample mean, directed value change and seconds between the first and last included samples. An empty selection returns `null`. Measurements use one segment of one channel. Source clocks can have different origins.

## Save and reopen

```ts
import { channelCsv, parseRun, serializeRun } from "@anksharskarp/sensor-atlas-core";

const text = serializeRun(lab.stop());
const run = parseRun(text);
const csv = channelCsv(run, "rotation");
```

Store the JSON string in a file, then pass the reopened run to `<RunInspector run={run} />`. The reader rejects unknown versions, nonfinite samples and timestamps that go backward within a segment. CSV contains `segment,time_s,value`. Keep the JSON alongside the CSV for units and clock metadata.

## Import a channel from CSV

In **Manual entry**, tap **Import CSV**. Choose a file up to 16 MB or paste these rows. Enter a run name, set Quantity to `power` and Unit to `W`, then tap **Inspect table**.

```csv
segment,time_s,value
0,0,60
0,30,60
1,0,60
1,60,60
```

The meter restarts after 30 seconds. Segment 1 shows 1.000 Wh for a minute at 60 W. Select **Segment 0** to see 0.500 Wh before the restart. Tap **Save run** to keep both segments together.

![CSV input and an inspection of the first 30 seconds at 60 W](images/csv.webp)

For one uninterrupted recording, use the header `time_s,value`. Times are in seconds and must increase within each segment. Use a period for decimals. A file takes precedence over pasted rows until you remove it. The source clock defaults to `csv`. Enter the original clock name to compare with a matching channel. In the SDK, pass the text to `parseChannelCsv` to get the same readings.
