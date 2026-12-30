# Sensor Atlas support

## Contact

Email William Zhang at [aerialconnection98@gmail.com](mailto:aerialconnection98@gmail.com) for help with Sensor Atlas or a privacy question. For a measurement issue, include the device model, operating system, app version, instrument, steps, expected reading and actual result with units.

You can also [search or open a public issue](https://github.com/Anksharskarp/device-sensor-atlas/issues). Use a built-in model or a short invented example and omit personal information, sensor recordings and server addresses.

## Check a measurement

Open **Phone roll** and tap **Jump to turning point**. The simulated gyroscope reads 0.00 rad/s at 1.50 s. Tap **Next sample** and look for −0.01 rad/s at 1.52 s. The question mark on the home screen opens **Help and privacy**, where you can find your app version and build.

Open **Pendulum motion** and tap **Play**. At 0.8 m and 25° with a damping rate of 0.14 s⁻¹, the full model gives a period of about 1.805 s. Increase the length to 0.9 m and check for about 1.914 s. Save the run and reopen it in **Saved runs**. Select **Data table** to inspect the original readings. These steps work offline without a sensor or account.

## Troubleshooting

- **No sensor readings.** Keep Pocket Lab in the foreground. In **Sensor hub**, tap **Connect sensors**. Check motion access in device settings and reconnect. A phone may lack a particular sensor. The [sensor guide](sensor-hub.md) explains each channel.
- **A probe will not connect.** Check the host, port, network and local network permission. Use a trusted `wss://` endpoint. For the expected message format, see [external probes](integration.md#external-probe-in-pocket-lab). Try the example in [Power meter](power.md) to check the analysis separately.
- **A reading needs a correction.** Open an active saved run, select the reading and choose [Edit data](sessions.md#edit-a-saved-recording). Apply or reset the fields before moving to another reading. Save a named copy. Restore archived runs before editing.
- **A run is missing.** Clear the search field and check **Archived**. Open a run there and tap **Restore run**. The native and browser libraries are separate. Share a session as JSON to move it between them. CSV contains just one channel.
- **Two runs won’t overlay.** Open both from the same list, either **Active** or **Archived**. Use [Align A and Align B](pendulum.md#compare-saved-runs-on-the-phone) to match the quantity, unit, clock and timestamp kind. A probe timestamp and a receipt timestamp can describe different events.
- **Two periods differ.** Select the same channel, segment and time interval in both tools. The browser opens the swing with a 1 to 10 s selection. The app starts with the full 12 s. Damping changes the period slightly as the swing decays. See [how cycles are counted](pendulum.md#how-the-sdk-counts-cycles).

[Privacy and deleting data](privacy.md) · [Using the browser workspace](workspace.md)
