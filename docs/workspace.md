# Browser workspace

[Open the workspace](https://anksharskarp.github.io/device-sensor-atlas/workspace/) to run a model or record your own readings. The plot, table and calculations all use the selected segment. Times on the cursors and in the data table belong to the source. The player shows elapsed time.

[![Gyroscope playback, probe connections and a simulated voltage signal](images/tour.webp)](https://anksharskarp.github.io/device-sensor-atlas/)

On the [home page](https://anksharskarp.github.io/device-sensor-atlas/), choose **Next turning point** to pause when the gyroscope reads zero. Use the step buttons or arrow keys to move 20 ms at a time. **Inspect run** puts cursor A on that sample of the [phone roll model](sensor-hub.md#try-the-phone-roll-model). Back returns to the same point.

Choose **Explore in 3D** to pause the motion. Select a part, drag to rotate it and choose **All parts** to return. The spinning wheel illustrates the instrument. The trace measures rotation about the phone’s y axis.

Scroll down to choose a probe or try the signal generator. Set a shape and frequency, then choose **Record signal**. The workspace opens with those settings. Review the duration and trigger before starting. The generator runs for up to 12 seconds at 200 Hz.

## Inspect a recording

[Try the phone roll](https://anksharskarp.github.io/device-sensor-atlas/workbench/inspect/?example=motion&channel=rotation.y&at=0.02) or choose **Open session JSON** to load your own data. Hover to preview a reading without changing the interval. Press **Escape** to dismiss the preview.

Drag across the graph to move the closer cursor. It stays under your control even if you cross the other marker. The graph uses source time. Each slider uses sample order. Tap a button beside the slider or focus it and press an arrow key to move one recorded sample. With an irregular probe, the time between steps can vary.

**Full interval** restores the endpoints of the current segment. **Export channel CSV** keeps the original readings. With **Power cycle** selected, the full segment gives 1.25 Wh. The **Compare periods** view opens a separate pair of recordings.

## Work offline

Open the workspace while connected and wait for **Ready offline** at the bottom of the page. Save a test run, disconnect and reopen **Run library** in the same browser. The simulations, guides and saved runs work offline. A WebSocket probe still needs a connection to its server.

If your browser offers [installation](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable), you can also launch the workspace from your home screen. Open the installed app once while online and check its library before going into the field. [Safari and a home screen app can have separate storage](https://webkit.org/blog/11338/).

If the offline copy is unavailable, save your work, reconnect and reopen the workspace over HTTPS with site storage enabled. Export important readings before clearing site data. Clearing it removes both the offline files and the browser library.

## Change the period of a pendulum

The opening simulation releases a pendulum from rest at 25° with a length of 0.80 m and damping of 0.14 per second. Move either cursor by dragging its letter or focusing it and pressing the arrow keys. The initial 1 to 10 s interval gives a period of about 1.81 s. The calculation uses complete cycles between rising crossings, so its cycle count can exclude partial swings at both ends.

Choose **Save run** and name it **80 cm**. Move **Length** to 1.20 m. On narrow screens, open **Settings** first. With the same release angle and damping the period rises to about 2.21 s. **Compare** lets you overlay the saved run. Each settings change starts a new simulation with its own readings.

The model integrates angular acceleration −(g/L) sin θ − bω using fourth-order Runge–Kutta at 50 Hz for 12 seconds. Here g is 9.81 m/s², L is length in metres, b is the damping rate and ω is angular velocity. The drawing shows the angle at the playback time. Its length scale adapts to the available space. The [ten swings exercise](https://anksharskarp.github.io/device-sensor-atlas/experiments/ten-swings/) uses a separate ideal 1.2 s signal.

## Record readings

Choose **New experiment**, then **Collect or enter data**.

- **Device motion** uses [browser motion events](https://www.w3.org/TR/orientation-event/#devicemotion). Allow motion access on a device that provides these events. Acceleration includes gravity in m/s². Rotation uses degrees per second. The clock is the [event timestamp](https://developer.mozilla.org/en-US/docs/Web/API/Event/timeStamp) in seconds and is marked as receipt time.
- **USB serial** and **Bluetooth UART** read newline-delimited time and value pairs from [compatible probes](probes.md).
- **WebSocket probe** accepts the [same numeric frames as Pocket Lab](integration.md#numeric-websocket-frames). Enter the quantity, unit and source clock. Use a trusted secure WebSocket address on the hosted site. A malformed frame starts a new segment. Check the status for rejected frames and out-of-order readings.
- **Manual entry** accepts one time in seconds and one value per line. Separate them with a comma or tab. To restore segment breaks, paste the entire channel CSV including its header. Supply the original quantity and unit.

For live sources, leave duration blank to stop manually or enter a number of seconds. A rising or falling threshold waits for a crossing and keeps the requested history on the trigger channel when available. The timer starts at the crossing. Switching tabs ends capture. Stopping before a crossing returns to the previous run. The preview shows up to 4,096 recent readings per channel. The recording holds up to 250,000 readings across channels.

## Check a measurement

Choose a channel to analyze it. **Second trace** offers channels with the same clock, timestamp kind and segment where readings overlap. Each trace uses the scale in its own color. **Data table** lists original readings at the primary channel’s timestamps. A dash means there was no matching sample.

The magnifier zooms to the cursors. **Show full run** restores the viewport. **Full interval** also moves both cursors back to the endpoints.

| Method | What to check |
| --- | --- |
| Summary | Period and frequency from rising crossings, or range and sample mean when the selection has too few crossings. |
| Statistics | Each selected reading has equal weight. Sample standard deviation uses n − 1 and needs two samples. RMS is the square root of the mean squared value. |
| Linear fit | Fit value against source time. In **Load cycle**, select 0 to 15 s. The slope is 4 W/s, the intercept is 0 W and R² is 1. R² is undefined for a constant signal. |
| Integral | Straight lines join consecutive readings. The full load cycle delivers 1.25 Wh over 120 s. |
| Timing gate | **Light gate** has two complete high pulses at 2 V, lasting 4 s and 1 s. Both edges must fall within the selection. |

## Save and compare

Under **Notes**, add an observation or label the sample at cursor A or B. Each marker records the channel, segment and source time. **Save run** keeps the session, analysis settings, cursors, notes and markers in this browser. Assign an experiment group to find related runs in **Run library**. Save a copy to keep a second analysis of the same data.

Open another run and select **Compare**. Choose a saved channel with the same quantity, unit, clock and timestamp kind. Select each start or a named marker to align the dashed trace. Only the plotted time changes. Measurements still use the solid trace. Saving keeps a reference to the comparison and the two alignment times. If the other run is deleted, the original still opens.

**Export** downloads a [v1 session](sessions.md) for Pocket Lab or a CSV of the selected channel across all segments. **Print report** includes the graph, selected measurements, notes and marker times. The raw files omit browser annotations and settings. Export before clearing site data.

## Rehearse a voltage trigger

Choose **New experiment → Signal generator**. Select a square wave at 2 Hz, leave the peak amplitude at 2 V and the offset at zero. Choose a rising threshold at 1 V, 20 pre-trigger samples and a duration of 1.5 s. The generator produces one sample every 5 ms. Its first rising transition occurs at 0.5 s. The saved trace starts at 0.4 s and includes the trigger. Press **Stop** to end a run early.

In Pocket Lab, choose **Signal generator**, select a waveform and check its original readings or use **Replay and collect**. The model produces a 12 s run at 200 Hz. Square waves switch between the offset plus and minus the peak amplitude.
