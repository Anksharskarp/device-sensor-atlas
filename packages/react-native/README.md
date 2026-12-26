# @anksharskarp/sensor-atlas-react-native

Add a live sensor chart, meter and recorder to a React Native screen.

```sh
npm install @anksharskarp/sensor-atlas-core@alpha @anksharskarp/sensor-atlas-react-native@alpha react-native-svg
```

In Expo, use `npx expo install react-native-svg` to select the SVG version for your SDK. Check the [installation guide](https://anksharskarp.github.io/device-sensor-atlas/docs/integration/) for peer versions and native setup.

## Inspect a sample recording

This screen runs without sensor permissions. The bundled gyroscope recording has a period of 1.2 seconds.

```tsx
import { ScrollView } from "react-native";
import { createPendulumRun } from "@anksharskarp/sensor-atlas-core";
import { RunInspector } from "@anksharskarp/sensor-atlas-react-native";

const run = createPendulumRun();

export default function Pendulum() {
  return (
    <ScrollView>
      <RunInspector run={run} analysis="period" />
    </ScrollView>
  );
}
```

For live data, create an instrument once, pass it to `InstrumentPanel` and write timestamped readings from your sensor callback. Set `threshold` to enable triggered capture.

Select a cursor and drag on the plot, step one sample at a time or tap a row in **Data table**. **Zoom to A–B** narrows the view to the selected interval. **Full plot** restores the segment without moving the cursors.

Pass `analysis={StatisticsReport}` to see the slope, intercept, R², sample standard deviation and root mean square. Use `IntegralReport` for area and time-weighted mean, or pass your own component. Both inspectors pass the original samples between the cursors to your report.

[Connect a sensor](https://anksharskarp.github.io/device-sensor-atlas/docs/) · [Write a measurement component](https://anksharskarp.github.io/device-sensor-atlas/docs/custom-instruments/)
