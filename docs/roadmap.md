# Development roadmap

The next field trial should reproduce a saved measurement in a second app using a physical sensor. A good first contribution is a recording and its expected result. It gives the next person something concrete to build against.

## Starting point

Both SDKs are [available on npm](integration.md#install-from-npm) at `0.1.0-alpha.8`. The [GitHub release](https://github.com/Anksharskarp/device-sensor-atlas/releases/tag/v0.1.0-alpha.8) includes both archives and the integrity manifest. The [public package check](releases.md#github-releases-and-pages) matched both archives byte for byte with npm.

A fresh Expo project installed both packages from npm and exported iOS and Android bundles. Increasing the simulated pendulum length from 80 cm to 90 cm increased the period by 0.109 s. Aligning the second trace at 0.02 s preserved the original timestamp. A [standalone Node project](integration.md#install-core-in-a-node-project) reproduced a 2 V·s integral from a binary probe frame.

In [build 5](pocket-lab-distribution.md#build-5-handoff), the iOS 27.2 simulators and Android 17 emulator reproduced 48.003 µT at 1.52 s in the phone roll model. On both platforms, a 0.8 m pendulum saved in build 4 reopened after an in-place upgrade with its 1.805 s period intact. Comparing it with a new 0.9 m recording gave +0.109 s.

The iPhone simulator recorded two intervals from a local WebSocket meter and imported the same readings from [CSV](sessions.md#import-a-channel-from-csv). A malformed frame separated 30 s at 60 W from 60 s at 60 W on a restarted clock. After relaunch, the app and SDK both read 0.500 Wh and 1.000 Wh from each recording. The physical probe and phone trials remain open.

Pocket Lab measures pulse width, period, static tilt and watt-hours. Its [sensor hub](sensor-hub.md) records up to three vector sources together. You can [edit a saved copy](sessions.md#edit-a-saved-recording), enter readings by hand, connect an external probe over WebSocket, archive and restore runs, or export session JSON and per-channel CSV. The [browser workspace](workspace.md) also supports [USB serial and Bluetooth UART probes](probes.md) in compatible browsers. After the [first online visit](workspace.md#work-offline), you can reopen saved runs and align them at named markers offline.

The [irregular flow fixture and hand calculation](custom-instruments.md#reproduce-an-interrupted-flow-reading) exercise a custom volume report with a ten-second gap. The reproducible result is 0.600 L over nine covered seconds.

The [mobile guide](pocket-lab-distribution.md) covers preview and production builds. The iPhone distribution archive and Android upload bundle are signed. Store testing remains open. The [original brief](../sensor-atlas-plan.md) sets the long-term targets. Track implementation in [GitHub Issues](https://github.com/Anksharskarp/device-sensor-atlas/issues) and link a merged change or a benchmark before marking a target complete.

## Public alpha follow-up

| Work item | First contribution | Acceptance |
| --- | --- | --- |
| Fresh-app installation | Pack the candidate commit and install the tarballs in a separate minimal Expo app and a bare React Native app. Document the peer versions, native install steps and one sensor callback. | Another developer can build the app, feed a known signal and recover the expected result using only the public imports. |
| Accessible inspection | In [Phone roll](sensor-hub.md#try-the-phone-roll-model), stepping A to sample 77 gave 48.003 µT at 1.52 s in Chromium, the iOS 27.2 simulator and the Android 17 emulator. B stepped back to 39.7727 µT at 11.98 s. Repeat with VoiceOver and TalkBack on physical phones. | A user can select either endpoint, step one acquired sample and hear the time, value and unit without dragging a marker. |

## Next milestone: recordings that survive interruptions

1. **Recover a partial recording.** Start in [Pocket Lab storage](../apps/pocket-lab/src/files.ts). Today the app writes a completed run through a temporary file. Add an appendable capture writer with bounded chunks, a session identifier and a finalization step. Keep the exported session readable by the current reader. First test the writer with an interruption between chunks. Then connect it to collection and add recovery on launch. Accept when killing the writer mid-chunk restores every completed chunk once, identifies the last reliable time and leaves a previously saved run readable. Test low storage and retry.
2. **Explain missing samples.** Extend source diagnostics with sequence counters when a source supplies them. Distinguish a reported transport loss, a rejected timestamp and an explicit disconnect. Add a recording fixture with a missing sequence number and a clock reset. Accept when live inspection and replay agree about both breaks and a measurement spanning one reports only covered time. Keep quantities from independent clocks on separate timelines until an alignment is supplied.
3. **Annotate and compare runs.** [Pocket Lab](pendulum.md#compare-saved-runs-on-the-phone) aligns two saved recordings while the comparison is open. The browser library saves markers and reopens comparisons locally. To bring that alignment to another device, agree on a portable representation for markers and the linked recordings. Introduce the reader and migration fixtures before the editor. Accept when two runs can be aligned, saved and reopened with their source times intact, and incompatible units or clocks receive an explanation.
4. **Record calibration.** Today a gain and offset produce a corrected copy. The original remains in the library. To keep the calibration history with the copy, start with one zero-offset probe. Store the raw value, unit, calibration parameters and the time at which they apply. Derive the corrected reading at inspection. Accept when a reader can reproduce both raw and corrected results after export and when an older uncalibrated file still opens.

Recovery can start immediately. Agree on the session representation before merging changes that persist diagnostics, markers or calibration. Update the schema, reader fixtures and [session guide](sessions.md) together.

## Field trials and beta

The device work can proceed once a signed preview build is available. Keep one row per trial with the app commit, phone model, OS, source and firmware, requested and observed rates, run length, interruptions, expected result and measured result. Attach a shareable recording and the steps to reproduce it.

- **Measure ten swings.** On an iPhone and an Android phone, collect a short and a long pendulum run. Check motion permission denial, retry, freeze while collecting, cursor placement, backgrounding, save, offline reopen and CSV sharing. Have a second person compare the periods using the files alone.
- **Measure capacity.** Feed four scalar channels at 100 samples/s each for ten foreground minutes. That gives 240,000 expected samples. Use a numbered source and count emitted, accepted and saved readings per channel. Record peak memory, p95 frame time and p95 ingestion-to-visible latency, with the method used to timestamp display. The brief proposes zero SDK drops and p95 display latency below 100 ms. Publish the actual results for each named phone, including misses.
- **Check first use.** Ask three makers to answer “How did the period change?” and two developers to embed the panel around their own data source. Record where each gets stuck, change the interface or guide, then repeat the failed step. Add tested combinations to a compatibility table with evidence from each trial.

## Stable release and independent instruments

Choose an instrument with a different physical quantity and a useful result. The built-in timing gate measures single-channel pulses. An independent author could package a flag-speed measurement using a known flag width, a fixture with two known event times and a React Native report. A second developer should be able to install it, connect an existing source and reproduce the interval without changing Atlas. Use that exercise to settle what belongs in a preset API.

Before calling the SDK stable, publish the tested compatibility table, format migration policy, recovery results and performance measurements. Document the supported public imports and how long a saved format will remain readable. Version Pocket Lab separately from the SDK. Use the [app distribution guide](pocket-lab-distribution.md) for tester and store releases.

## Maintaining the backlog

Use one issue per independently testable outcome. Name the package or app surface, record the current behavior, list dependencies and finish with a result someone else can check. An issue that needs a physical device should name the device or source needed. At release time, move unfinished issues to the next milestone, link the shipped work from the release notes and refresh the starting point above.
