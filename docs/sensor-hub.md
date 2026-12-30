# Sensor hub and timing gate

How long does a magnet stay near the phone? Open **Sensor hub** in Pocket Lab and select **Connect sensors**. Rest the phone on a table. Open **Channels**, choose **field** and watch the resting magnitude. Start a 10 s collection, move the magnet near the phone and away again, then wait for collection to stop. Keep a little quiet time on each side.

## Try the phone roll model

In Sensor Atlas, tap **Phone roll** or choose **Try simulated phone** in **Sensor hub**. The simulation runs offline without permissions. Tap **Jump to turning point**. At 1.50 s the gyroscope reads 0.00 rad/s. Step back to 1.48 s for +0.01 rad/s, or ahead to 1.52 s for −0.01 rad/s.

At 1.52 s, tap **Magnetometer** and choose **Inspect sample**. Cursor A reads 48.003 µT on **field.z**. This is sample 77 of 601. Swipe the scale left by four marks to reach 1.60 s and 47.9764 µT. Tap **B** above the trace to move the other cursor.

Use **Data table** for the stored value or **Channels** to select another axis or magnitude. **Back to playback** returns to the paused sample. **Save run** keeps all twelve channels.

On the [Experiments page](https://anksharskarp.github.io/device-sensor-atlas/experiments/), selecting a sensor pauses the roll. Use the step buttons or arrow keys to move one 20 ms sample. **Inspect run** opens the chosen axis with cursor A at that time. Open **All channels** below the plot to compare the components at either cursor.

[![The simulated magnetometer selected at 1.52 seconds on the Experiments page](images/phone-roll.png)](https://anksharskarp.github.io/device-sensor-atlas/experiments/)

The recording contains two six-second rolls and 601 samples per channel. **Next turning point** advances to the next reversal at 1.50, 4.50, 7.50 or 10.50 s. After the last one, **First turning point** returns to 1.50 s.

At zero seconds the field components are 30, 0 and 40 µT. Their length stays at 50 µT while the phone rolls. The model rotates about the y axis with a peak angle of 0.36 radians. The gyroscope reaches its greatest speed when the phone passes through level. The surrounding dots illustrate the motion. Only the traces and numeric readings represent model values.

Choose [field magnitude](https://anksharskarp.github.io/device-sensor-atlas/workbench/inspect/?example=motion&channel=field) and set the timing gate to 50 µT. The trace stays flat and the gate finds no pulses. Switch to **field.z** to see a component change as the phone turns. The same check works for gravity at 1 g.

## Inspect a pass

Choose **Inspect last run**, then **Timing gate**. Enter a level above the resting field and below the peak, in µT. Choose **High pulse**. If the field dropped instead, put the level between the minimum and the resting value and choose **Low pulse**. Use the cursors to exclude unrelated motion. Check acceleration and rotation separately for signs that the phone moved.

Save the run and reopen it in **Saved runs**. The gate is an analysis setting. Record your level and polarity separately so someone else can repeat the measurement. Share the session JSON to preserve all channels or export individual channels as CSV.

## What gets recorded

Each callback contributes x, y, z and their Euclidean length. A reading of (3, 4, 0) µT gives 5 µT. The magnitude loses direction, so choose an axis for signed quantities.

| Source | Channel and axes | Unit |
| --- | --- | --- |
| [Expo Accelerometer](https://docs.expo.dev/versions/latest/sdk/accelerometer/) | acceleration, acceleration.x, .y, .z | g including gravity |
| [Expo Gyroscope](https://docs.expo.dev/versions/latest/sdk/gyroscope/) | rotation, rotation.x, .y, .z | rad/s |
| [Expo Magnetometer](https://docs.expo.dev/versions/latest/sdk/magnetometer/) | field, field.x, .y, .z | µT |

The app checks availability and requests permission for each source. Reconnect to retry. Missing sources leave empty channels. The requested interval is 20 ms. Check the displayed rate for each channel. Each sensor keeps its source timestamps in seconds and a distinct clock label. Do not subtract timestamps across sensors without establishing alignment.

Manual capture stops at **Stop** or the shared 250,000-sample limit. Timed capture also stops at its deadline. Leaving the screen, disconnecting or backgrounding stops collection and retains the completed run in memory. Save before closing the app or collecting another run.

## Reproduce the gate without hardware

Open the [light gate model](https://anksharskarp.github.io/device-sensor-atlas/workbench/inspect/?example=gate). The signal rises from 0 to 4 V between 10 and 12 s, holds until 13 s, then falls to zero at 17 s. At 2 V the crossings are 11 and 15 s. The highlighted span lasts 4 s. Choose **Next pulse** to find the 1 s pass. Download the example JSON and import it in Pocket Lab to repeat the reading.

![The first of two pulses highlighted from 11 to 15 seconds at a level of 2 volts](images/light-gate.png)

For a custom report, pass acquired readings between the cursors to the public API.

```ts
import { measurePulses, parseRun } from "@anksharskarp/sensor-atlas-core";

export function lightGate(json: string) {
  const { light } = parseRun(json).samples;
  return measurePulses(light, { segment: 0, level: 2, polarity: "high" });
}
```

A high pulse includes values at or above the level. A low pulse includes values at or below it. Both edges must occur inside the selection on one segment. A single touch with zero duration is ignored. The gate always uses straight lines between adjacent readings, even when the integral uses a hold. Noise can create extra crossings. A pulse shorter than the sampling interval may be missed.
