# Installation and sources

## Install from npm

The [core SDK](https://www.npmjs.com/package/@anksharskarp/sensor-atlas-core) records and measures readings. The [React Native SDK](https://www.npmjs.com/package/@anksharskarp/sensor-atlas-react-native) adds the panel, plots and cursors. Install both at the same version.

In an Expo SDK 58 project with React 19.3.0 and React Native 0.88.2, run the following commands.

```sh
npx expo install react-native-safe-area-context react-native-svg
npm install @anksharskarp/sensor-atlas-core@0.1.0-alpha.8 @anksharskarp/sensor-atlas-react-native@0.1.0-alpha.8
```

Upgrading to alpha.8 adds a peer dependency on [react-native-safe-area-context](https://docs.expo.dev/versions/latest/sdk/safe-area-context/). If your native build doesn’t include it, install it and rebuild. Wrap your app in `SafeAreaProvider` as in the [inspector example](../packages/react-native/README.md#inspect-a-sample-recording).

Use [`parseChannelCsv`](../packages/core/README.md#read-a-meter-spreadsheet) to read a meter file and [`editRun`](../packages/core/README.md#correct-a-reading) to correct a reading in Node or on a phone.

Open existing v1 sessions with [trace alignment](../packages/core/README.md#align-two-recordings) or the [React Native comparison view](../packages/react-native/README.md#compare-recordings).

For phone motion input, run `npx expo install expo-sensors` and follow the [gyroscope setup](#expo-gyroscope). The panel also accepts readings from your own callback.

## Earlier checkout imports

The repository still resolves `@sensor-atlas/core` and `@sensor-atlas/react-native` as local development aliases. In a separate app, replace those imports with `@anksharskarp/sensor-atlas-core` and `@anksharskarp/sensor-atlas-react-native`. Keep any subpath, such as `/websocket`. Session files still use v1.

## Install from a checkout

Use Node.js 24. Build both packages before packing them so the panel can resolve core's declarations.

```sh
npm ci
npm run build
mkdir -p dist
npm pack -w @anksharskarp/sensor-atlas-core -w @anksharskarp/sensor-atlas-react-native --pack-destination ./dist
```

In an Expo SDK 58 project using React Native 0.88.2 and React 19.3, install the tarballs together. Replace `/path/to/atlas` with the checkout path.

```sh
npx expo install react-native-safe-area-context react-native-svg expo-sensors
npm install /path/to/atlas/dist/anksharskarp-sensor-atlas-core-0.1.0-alpha.8.tgz /path/to/atlas/dist/anksharskarp-sensor-atlas-react-native-0.1.0-alpha.8.tgz
```

For a development build, run `npx expo run:ios` or `npx expo run:android` after adding the sensor module. On iOS, configure the motion permission text with the Expo Sensors config plugin. Pocket Lab includes an [example configuration](../apps/pocket-lab/app.json). [Expo Gyroscope](https://docs.expo.dev/versions/latest/sdk/gyroscope/)

For a bare React Native 0.88.2 app on React 19.3, install `react-native-safe-area-context@5.11.1`, `react-native-svg@15.16.0` and the same two tarballs. Run `bundle exec pod install` in the app's `ios` directory and rebuild the native app. Pass readings from your existing source to the panel. [React Native SVG installation](https://github.com/software-mansion/react-native-svg#installation)

## Install core in a Node project

In a separate directory with a `package.json`, install core and check the bundled pendulum period.

```sh
npm install @anksharskarp/sensor-atlas-core@0.1.0-alpha.8
node --input-type=module <<'JS'
import { createPendulumRun, measurePeriod } from "@anksharskarp/sensor-atlas-core";
const { rotation } = createPendulumRun().samples;
console.log(measurePeriod(rotation, { segment: 0 }).periodSeconds.toFixed(1), "s");
JS
```

The expected result is **1.2 s**.

Copy the [packet decoder](../examples/millivolt-probe.ts) and [voltage measurement](../examples/measure-probe.ts) into that directory. With Node.js 24 and `"type": "module"` in the project manifest, run `node measure-probe.ts`. The two readings rise from −1 V to 3 V over two seconds. Reopening the run and integrating the linear ramp gives **2 V·s over 2 s**.

## Expo Gyroscope

The gyroscope provides a timestamp in seconds and angular velocity in radians per second on each device axis. Pocket Lab requests motion permission, chooses a 20 ms update interval and removes its subscription on disconnect. The interval is a request. Use the sensor's timestamp for each reading. [Expo Gyroscope](https://docs.expo.dev/versions/latest/sdk/gyroscope/)

```ts
const subscription = Gyroscope.addListener(({ timestamp, z }) => {
  lab.write("rotation", { t: timestamp, value: z });
});

// When the source disconnects:
subscription.remove();
lab.gap("rotation");
```

The [complete adapter](../apps/pocket-lab/src/gyroscope.ts) handles availability, permissions and cleanup during setup. The [experiment screen](../apps/pocket-lab/src/GyroscopeScreen.tsx) stops collection when the app enters the background. When an instrument is retired, remove its source subscriptions and call `lab.dispose()`.

## External probe in Pocket Lab

Open **External probe** and enter the physical quantity, unit and clock name from your source. For a voltmeter, use `voltage`, `V` and the board’s clock name. Select **Use these settings** and enter the WebSocket address.

**Connect probe** starts live inspection. Press **Collect** or arm a threshold when the signal is ready. **Connect and collect** starts recording as soon as the connection opens. Each frame carries one reading or a batch for the selected channel. Disconnecting ends the capture, including when the source closes the socket. Tap **Save run** to keep it for later or share it under **Saved runs**.

For a voltage ramp from 0 V at 0 s to 4 V at 2 s, the linear integral is 4 V·s and the time mean is 2 V. Choose **Hold previous** if the source held 0 V until the second reading. The integral is then zero. The same settings work in the [browser inspector](https://anksharskarp.github.io/device-sensor-atlas/workbench/inspect/).

## Numeric WebSocket frames

For a sensor that sends one text frame per reading, carry time and value together:

```json
{"t":12.4,"value":0.731}
```

A source can also send a nonempty JSON array in acquisition order:

```json
[{"t":12.4,"value":0.731},{"t":12.5,"value":0.744}]
```

One malformed reading rejects the whole frame and calls `onInvalid` once. Starting in alpha.5, the first rejection after a valid reading also ends that segment. A threshold cannot fire across the missing data. Remove any extra `lab.gap()` from your callback. Consecutive rejections share one gap and a restarted probe clock can resume at zero.

In a well-formed frame, duplicate and older times follow the instrument’s usual out-of-order policy. A threshold can fire between two readings in the same frame.

Import `bindSocket` from `@anksharskarp/sensor-atlas-core/websocket`. See the [probe example](../examples/websocket.ts). The sender supplies `t` in seconds on the declared clock. If only receipt time is available, timestamp frames on arrival and declare `timestampKind: "receipt"`.

```ts
const lab = createInstrument({
  channels: { probe: { quantity: "voltage", unit: "V", clock: "board" } },
});
const disconnect = bindSocket(socket, lab, "probe", () => console.warn("Invalid probe frame"));
```

Closing the socket marks a gap. Call `disconnect()` to detach the adapter early. The app owns the connection and can attach a new socket after reconnecting. [WebSocket message events](https://websockets.spec.whatwg.org/#feedback-from-the-protocol)

## Replay a fixture

Open the 50 Hz pendulum recording at 1.50 s. Pass the original reading from the channel so the inspector can locate its segment and sample index.

```tsx
import { ScrollView } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { createPendulumRun } from "@anksharskarp/sensor-atlas-core";
import { RunInspector } from "@anksharskarp/sensor-atlas-react-native";

const run = createPendulumRun();

export default function Pendulum() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView>
          <RunInspector run={run} initialChannel="rotation" initialReading={run.samples.rotation[75]} />
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
```

Cursor A starts at sample 76 of 601. Tap **Next sample** to reach 1.52 s. Select B to move the other endpoint. For a custom plot, pass two readings from the visible segment to [`TracePlot`](../packages/react-native/README.md#inspect-a-sample-recording) with `selection={{ a, b, active: "A" }}`.

For a [saved recording](sessions.md), call `parseRun(json)` once and take the reading from that run. A copied reading leaves the default selection in place.

## Edit a copy

Pass `onSaveCopy` to `RunInspector` to show **Edit data**. The [runnable example](../packages/react-native/README.md#edit-a-copy) keeps both versions in memory. To keep a copy across launches, write the run to a new file in your callback.

Choose **Calibrate**, enter a gain of 2, tap **Apply calibration** and **Save copy**. The first rotation reading doubles to 4 rad/s. Tap **Open original** to see 2 rad/s again. Both traces have a period of 1.200 s.

![The edited pendulum starts at 4 rad/s on the left and the original starts at 2 rad/s on the right.](images/sdk-editor.webp)

## Decode a probe’s own wire format

Pass a synchronous decoder as the fifth argument to `bindSocket`. It receives the message’s data and returns one sample or a nonempty array on the bound channel. Convert timestamps to seconds and values to the channel’s declared unit. Throw when a packet cannot be decoded. A decoder error or invalid output calls `onInvalid` once and the next frame can still be read.

The [millivolt probe decoder](../examples/millivolt-probe.ts) reads six-byte little-endian records. The first four bytes hold unsigned milliseconds on the probe clock and the last two hold signed millivolts. Set a browser socket’s binary type to receive an array buffer for each binary message. [WebSockets Standard](https://websockets.spec.whatwg.org/#dom-websocket-binarytype)

```ts
import { createInstrument } from "@anksharskarp/sensor-atlas-core";
import { bindSocket } from "@anksharskarp/sensor-atlas-core/websocket";
import { decodeMillivolts } from "./millivolt-probe.ts";

const lab = createInstrument({
  channels: { voltage: { quantity: "voltage", unit: "V", clock: "probe" } },
});
socket.binaryType = "arraybuffer";
const detach = bindSocket(socket, lab, "voltage", () => console.warn("Invalid packet"), decodeMillivolts);
```

Call `lab.gap("voltage")` before writing readings after a known probe clock reset. Call `detach()` when retiring the binding.
