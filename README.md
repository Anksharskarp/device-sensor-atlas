# Sensor Atlas

Record, inspect and compare experiments in the [browser workspace](https://anksharskarp.github.io/device-sensor-atlas/workspace/) or on a phone with Pocket Lab. The Sensor Atlas SDK provides the recorder, measurement functions and embeddable React Native instruments.

[![Adjust pendulum length and inspect the angle and angular velocity between two cursors](docs/images/workspace.png)](https://anksharskarp.github.io/device-sensor-atlas/workspace/)

In the opening simulation, save the 80 cm run and increase the length to 1.20 m. The period rises from about 1.81 s to 2.21 s. Choose **Compare** to overlay your first run. Under **New experiment**, record motion, connect a probe or enter a table of readings. Before going [offline](docs/workspace.md#work-offline), check for **Ready offline** at the bottom of the workspace.

Try the [interactive gyroscope](https://anksharskarp.github.io/device-sensor-atlas/). Choose **Next turning point** to catch the instant the phone changes direction. Step one sample forward and choose **Inspect run** to see that reading at cursor A. Use **Explore in 3D** to [take the gyroscope apart](docs/design.md), or scroll down to connect a probe or generate a voltage signal.

[Workspace guide](docs/workspace.md) · [Phone sensor models](https://anksharskarp.github.io/device-sensor-atlas/experiments/) · [Connect a probe](docs/probes.md) · [Write a measurement component](docs/custom-instruments.md)

## Install the SDK

In a React Native 0.88.2 app with React 19.3, install both SDKs at the same version.

```sh
npm install @anksharskarp/sensor-atlas-core@0.1.0-alpha.8 @anksharskarp/sensor-atlas-react-native@0.1.0-alpha.8 react-native-safe-area-context@5.11.1 react-native-svg@15.16.0
```

The [alpha release](https://github.com/Anksharskarp/device-sensor-atlas/releases/tag/v0.1.0-alpha.8) adds [editing on a copy](docs/sessions.md#edit-a-saved-recording) and [CSV import](docs/sessions.md#import-a-channel-from-csv). Existing v1 recordings still open. The npm `latest` tag still points to `0.1.0-alpha.2`.

For Node.js, install [core](https://www.npmjs.com/package/@anksharskarp/sensor-atlas-core) alone. The [React Native package](https://www.npmjs.com/package/@anksharskarp/sensor-atlas-react-native) adds the instrument panel and recording inspector. See [installation and sources](docs/integration.md) for Expo setup and a first measurement.

## Run Pocket Lab

![Pocket Lab on the iPhone simulator showing the instruments, a simulated phone roll and two aligned pendulum runs](docs/images/pocket-lab.png)

Use Node.js 24 and npm. From the repository root:

```sh
npm ci
npm run build
npm start -w pocket-lab
```

Open the app in an Expo SDK 58 development build or a matching Expo Go client. Try **Next sample** on the home screen, then open **Pendulum motion**. The time stays at 0.02 s. Save the 80 cm run, increase the length twice and save again. In **Saved runs**, open the shorter pendulum, tap **Compare** and choose the longer one. The [period increases by 0.109 s](docs/pendulum.md#compare-saved-runs-on-the-phone).

Open [Phone roll](docs/sensor-hub.md#try-the-phone-roll-model) and tap **Jump to turning point**. At 1.50 s the gyroscope reads 0.00 rad/s. Advance one sample and select **Magnetometer**. Tap **Inspect sample** to read 48.003 µT at 1.52 s. Swipe the scale below the graph to move one reading per tick. This simulation also works on a device without a gyroscope.

Choose **Pendulum timer** to open the reference recording. Place cursor A at the first positive peak and B at the last. The ten cycles span 12 seconds, giving an average period of 1.2 seconds. Use **Previous sample** and **Next sample** to place a cursor precisely.

Choose **Replay and collect** to feed the same samples through the live panel at their original pace. For a phone reading, choose **Gyroscope**, grant motion access and select an axis.

For a hands-free start, choose **Set threshold trigger**, enter a level in rad/s and arm a rising or falling crossing. **Inspect last run** reports the mean period and cycle range between the cursors.

After collection, name the run and tap **Save run**. In **Saved runs**, search by name, channel, quantity or unit. Open a recording to inspect it, share its JSON, export a channel as CSV or move it to **Archived**. A teammate can use **Import session JSON** to reopen the original readings. From **Archived**, restore a run or confirm permanent deletion.

Move the cursors to select an interval. Tap **Zoom to A–B** to expand it, or **Data table** to read the exact values. Select **Statistics and fit** for a slope, sample standard deviation and RMS.

To correct a reading, select it on the graph or in the table and tap **Edit data**. You can also zero a channel, calibrate it or exclude a bad interval. [Save a copy](docs/sessions.md#edit-a-saved-recording) to compare the result with the original.

[Help and support](docs/support.md) · [Privacy policy](docs/privacy.md)

| Experiment | Source | Result |
| --- | --- | --- |
| [Signal generator](docs/workspace.md#rehearse-a-voltage-trigger) | Simulated voltage | Sine, triangle or square wave with adjustable frequency, amplitude and offset |
| Manual entry | Enter readings or [import a CSV](docs/sessions.md#import-a-channel-from-csv) | Integral, sample statistics and linear fit |
| [Sensor hub](docs/sensor-hub.md) | Accelerometer, gyroscope and magnetometer | Three axes and magnitude per sensor |
| [Timing gate](docs/sensor-hub.md#reproduce-the-gate-without-hardware) | Saved channel or live selection | Duration of each complete high or low pulse |
| [Pendulum timer](docs/pendulum.md) | Gyroscope or replay | Period, frequency and cycle range |
| [Static tilt](docs/tilt.md) | Three-axis accelerometer | Angle from a stationary reference |
| [Power meter](docs/power.md) | External wattmeter or model load | Watt-hours and time-weighted mean power |

For a different sensor, choose **External probe**, enter its quantity, unit and source clock, then connect its WebSocket address. **Connect and collect** records from the first frame. A voltage probe, for example, can report in volts throughout capture, inspection and CSV export. [Probe setup and frame format](docs/integration.md#external-probe-in-pocket-lab)

For a custom packet format, [run the standalone Node probe example](docs/integration.md#install-core-in-a-node-project) to decode millivolts, reopen a recording and reproduce its integral.

## Embed a panel

Create one instrument per experiment screen. Pass source timestamps in seconds and values in the declared unit.

```tsx
import { useEffect, useState } from "react";
import { createInstrument } from "@anksharskarp/sensor-atlas-core";
import { InstrumentPanel } from "@anksharskarp/sensor-atlas-react-native";

type Subscribe = (onSample: (seconds: number, radiansPerSecond: number) => void) => () => void;

export function Experiment({ subscribe }: { subscribe: Subscribe }) {
  const [lab] = useState(() => createInstrument({
    channels: {
      rotation: { quantity: "angularVelocity", unit: "rad/s", clock: "phone" },
    },
  }));

  useEffect(() => {
    const unsubscribe = subscribe((t, value) => lab.write("rotation", { t, value }));
    return () => {
      unsubscribe();
      lab.gap("rotation");
      if (lab.collecting) lab.stop();
    };
  }, [lab, subscribe]);

  return <InstrumentPanel instrument={lab} analysis="period" threshold runName="Short pendulum" />;
}
```

Tap **Collect**, move the sensor, then tap **Stop**. **Inspect last run** opens the captured samples. **Freeze plot** holds the displayed history while acquisition continues. For setup and subscription cleanup, see the [integration guide](docs/integration.md).

For a worked custom report, [measure 0.600 L from a saved flow recording](docs/custom-instruments.md#reproduce-an-interrupted-flow-reading).

## Packages

| Package | Contents |
| --- | --- |
| [@anksharskarp/sensor-atlas-core](packages/core) | Manual, timed and threshold capture, trace alignment, period comparison, pulse timing, static tilt, numerical integration, WebSocket input, session editing, JSON and per-channel CSV import and export |
| [@anksharskarp/sensor-atlas-react-native](packages/react-native) | InstrumentPanel, TracePlot, Meter, CaptureControls, TimeCursor, RunInspector and RunComparison |
| [Pocket Lab](apps/pocket-lab) | Expo reference app built with both packages |

The SDKs share the [v1 recording format](docs/sessions.md). Use [`alignTraces`](packages/core/README.md#align-two-recordings) to keep the original timestamps or [`RunComparison`](packages/react-native/README.md#compare-recordings) to place the markers on a phone.

## Develop

```sh
npm test
npm run build
npm run check -w pocket-lab
npm run site
```

Run `npm run check:packages` to pack the SDKs, install them in an isolated app and bundle Pocket Lab for iOS and Android.

The site builds into `site/dist`.

## Contribute and release

Start with the [contributor guide](CONTRIBUTING.md) for setup, code and writing conventions, commits and review. The [development roadmap](docs/roadmap.md) lists open work and how to verify each milestone. The [original project brief](sensor-atlas-plan.md) describes the experiments behind it.

Maintainers can follow the [SDK release guide](docs/releases.md) to rehearse, publish and verify a package release. For signed tester builds and store submissions, use the [Pocket Lab distribution guide](docs/pocket-lab-distribution.md).

## License

Copyright William Zhang. [BSD 3-Clause](LICENSE).
