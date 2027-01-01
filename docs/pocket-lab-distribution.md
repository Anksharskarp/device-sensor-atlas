# Distributing Pocket Lab

Pocket Lab is the Expo app in [apps/pocket-lab](../apps/pocket-lab). The SDK CI job exports JavaScript bundles for iOS and Android. Installing Pocket Lab on a tester’s phone requires a native build and signing credentials. This guide starts at the handoff from the bundle check to a maintainer preparing that build.

## Prepare a build candidate

1. Review [app.json](../apps/pocket-lab/app.json) with William. Both platform identifiers currently read `org.sensoratlas.pocketlab`. Verify ownership and the intended Expo, Apple and Google accounts before registering the identifiers or creating store records. Choose a user-facing app version and unique iOS build number and Android version code.
2. Start from a clean candidate commit. Run `npm ci`, `npm run build` and `npm run check:packages` at the repository root. Record the source commit, SDK versions and Expo version. Inspect the requested permissions, motion explanation and file sharing behavior. Prepare the store descriptions, support contact, privacy disclosures and screenshots from the actual app.
3. From `apps/pocket-lab`, run `npx expo install --check`. Link the approved project with `eas init` and review the resulting project ID before committing. [eas.json](../apps/pocket-lab/eas.json) uses internal distribution for preview and store distribution with automatic build increments for production. Check the remote build numbers before the first store build. Keep signing and submission keys in the platform credential services. [EAS project setup](https://docs.expo.dev/build/setup/) · [Remote versioning](https://docs.expo.dev/build-reference/app-versions/)
4. The [app manifest](../apps/pocket-lab/package.json) runs `eas-build-post-install` to compile both SDKs before Metro resolves their `dist` exports. Rehearse with `npm ci` followed by `npm run eas-build-post-install -w pocket-lab` at the root of a fresh checkout. Verify the hook in the build log and record the EAS CLI version and build IDs. [EAS monorepo builds](https://docs.expo.dev/build-reference/build-with-monorepos/) · [Build hooks](https://docs.expo.dev/build-reference/npm-hooks/)

For local Android builds, check that Gradle bundles the workspace SDK changes. If the bundling task reports `UP-TO-DATE` after a change to the SDK, rebuild the packages and run `./gradlew :app:createBundleReleaseJsAndAssets --rerun` from the generated Android directory before packaging. Compare the JavaScript in the test APK and upload bundle.

Check the [editor on Android](images/calibration.webp) after several cold starts with the system bars visible. The top controls must stay below the status bar. In a saved power example, open **Edit data** and tap **Cancel**. Reopen it, [double the gain](sessions.md#edit-a-saved-recording) and tap **Save copy**. After relaunch, check for 2.500 Wh in the copy and 1.250 Wh in the original.

Save the [meter example](sessions.md#import-a-channel-from-csv) as `meter.csv` in Downloads. Use **Choose CSV file** in Manual entry to [open it on Android](images/android-csv.webp). Check for 1.000 Wh in segment 1 and 0.500 Wh in segment 0. Pasting the rows skips the file picker and its file type checks.

## Store listing

The installed app and both listings use **Sensor Atlas**. Pocket Lab is the instrument catalog inside the app. The current iOS target is iPhone. Keep the metadata and captures specific to the platforms in this build.

| Field | English (US) |
| --- | --- |
| Name | Sensor Atlas |
| Subtitle | Record and compare experiments |
| Short description | Measure motion, replay experiments and compare sensor readings on your phone. |
| Category | Education |
| Keywords | physics,gyroscope,pendulum,accelerometer,magnetometer,graph,probe,voltage,energy,csv,tilt |
| Promotional text | Find the instant a phone changes direction, compare two pendulum swings or measure energy from a power trace. Try each experiment offline. |
| Marketing | [Sensor Atlas](https://anksharskarp.github.io/device-sensor-atlas/) |
| Support | [Sensor Atlas support](https://anksharskarp.github.io/device-sensor-atlas/docs/support/) |
| Privacy | [Sensor Atlas privacy policy](https://anksharskarp.github.io/device-sensor-atlas/docs/privacy/) |

**Description**

How does the length of a pendulum change its swing? Set the length, play the experiment and follow the angle and rotation traces. Save a second run and line up the two graphs to measure the difference.

With Sensor Atlas, you can also explore how a phone senses motion. Play a simulated roll, jump to the turning point and step through the gyroscope, acceleration and magnetic field readings one sample at a time.

Use the sensor hub to record from the sensors available on your phone. Start a timed run or set a gyroscope threshold. Enter readings by hand, import a CSV table, generate a test signal or connect a compatible WebSocket probe.

Place two cursors on a graph to inspect individual samples, time a pulse, fit a line or measure energy from a power trace. In a saved recording, correct a reading, cut out a bad interval or calibrate a channel. Save a copy to compare with the original.

Keep recordings on your device. Search by name or unit, compare two runs and share a complete session as JSON or a single channel as CSV.

The built-in experiments work offline without an account. Live measurements depend on your phone's hardware and permissions. Keep Sensor Atlas open during collection. External measurements require a compatible probe and network connection.

**Reviewer walkthrough**

No account, subscription or external equipment is needed for these examples. The app opens on Pocket Lab. The question mark opens Help and privacy.

1. Open Phone roll and tap Jump to turning point. The gyroscope reads 0.00 rad/s at 1.50 s. Tap Next sample to see −0.01 rad/s at 1.52 s. Select Magnetometer and tap Inspect sample. Cursor A shows 48.003 µT at sample 77 of 601. Tap Back to playback, save the run and reopen it from Saved runs.
2. Return to Instruments and open Pendulum motion. Save the 0.8 m model. Tap the plus next to Length twice to reach 0.9 m and save again. Open Saved runs, choose the 0.8 m run, tap Compare and choose 0.9 m. The period increases by 0.109 s.
3. Open Power meter. The example measures 1.250 Wh. Tap Save run, then open the 60 W load cycle in Saved runs. Tap Edit data, choose Calibrate and set Gain to 2. Tap Apply calibration and Save copy. The copy shows 2.500 Wh. The original still shows 1.250 Wh.
4. To try device hardware, open Sensor hub, tap Connect sensors and allow motion access if prompted. Pick 10 s and tap Collect. Leave the app in the foreground. Unavailable sensors are identified individually. Choose Try simulated phone to continue without access. Only user-entered WebSocket addresses require a probe server.

**TestFlight focus**

Check that the gyroscope changes sign at the turning point, saved runs reopen after relaunch and the two pendulum periods differ by 0.109 s. Try saving a calibration and reopening both versions. On a phone, deny motion access, try the simulation, then allow access in Settings and reconnect. Note the phone model, OS and build with any issue. Leave private readings and network addresses out of reports.

## Build 5 handoff

Version 0.1.0 uses iOS build 5 and Android version code 5. The [release source](https://github.com/Anksharskarp/device-sensor-atlas/tree/3d700391d97084d33af5d78eb8c55a6992e51c26) pins both SDKs at `0.1.0-alpha.8`. The identifiers stay at `org.sensoratlas.pocketlab`. The phone captures use English (US) and sample recordings. Keep each size together in this order.

| Screen | What to capture |
| --- | --- |
| Phone roll | Jump to 1.50 s so the simulated gyroscope reads 0.00 rad/s. |
| Instruments | Show the initial pendulum and sensor list. |
| Sample inspector | At 1.52 s, select Magnetometer and open Inspect sample. Show both cursors and the scale. |
| Pendulum motion | Play the 0.8 m model to show both traces and settings. |
| Comparison | Align the two pendulums at zero and show the +0.109 s difference. |
| Marker | Choose Align B and step to 0.02 s. |
| Saved runs | Relaunch with the simulated phone and both pendulums saved. |
| Edit data | Show the power example after applying a gain of 2 and before saving the copy. |

For iPhone, start with the 1206 × 2622 screenshots from the iPhone 17 Pro simulator under **Dynamic Island (medium display)**. The large sets are 1320 × 2868 for Dynamic Island and 1284 × 2778 for Face ID. The Android phone captures are 1080 × 1920. Upload individual PNGs and keep each set separate from the icons and feature graphic.

The iPhone Duo outer display was tested separately. Capture the inner display in [Device Hub](https://developer.apple.com/documentation/xcode/interacting-with-your-app-in-device-hub) before using the Duo listing. [Apple’s screenshot requirements](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/) change in April 2027 for builds using the iOS 27.1 SDK or later.

**Assets and disclosures**

- Use the [opaque iOS icon](../apps/pocket-lab/assets/icon.png) and [adaptive foreground](../apps/pocket-lab/assets/foreground.png) on the configured dark background. Use full-screen captures from the running app and check each set after exporting to opaque RGB. Prepare a 512 × 512 Play icon and 1024 × 500 feature graphic. [Google Play preview assets](https://support.google.com/googleplay/android-developer/answer/9866151)
- Open **Help and privacy** and check both public links and the email address. See [Apple’s version metadata reference](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/). Confirm the developer name, support contact and privacy contact in the store account. Check the final binary and its SDKs against the [privacy policy](privacy.md) before completing the store forms. Include file imports, user-directed sharing, local network access and any future telemetry in the review. [Apple review guidelines](https://developer.apple.com/app-store/review/guidelines/) · [Google Play user data policy](https://support.google.com/googleplay/android-developer/answer/10144311)

## Put a preview on phones

Run the following from the app directory under the approved Expo account. The Android preview produces an APK. For iOS ad hoc distribution, register the test devices and use a provisioning profile that includes them. Share the build link with the test group. [EAS internal distribution](https://docs.expo.dev/build/internal-distribution/)

```sh
eas build --platform android --profile preview
eas build --platform ios --profile preview
```

On each phone, try motion permission denial and retry, record a short swing, disconnect a probe during collection and reopen the captured run offline. Export the JSON and inspect it on a second device. Record the phone, OS, build ID and result against the [field trial](roadmap.md#field-trials-and-beta). Use a model run for a reproducible calculation and a physical recording for the hardware check.

## Apple TestFlight and App Store

- Confirm the App Store Connect app record, bundle ID and signing team. For build 5, verify the extracted files with `shasum -a 256 -c SHA256SUMS` and upload the signed `SensorAtlas.ipa` through [Transporter](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/). For a new EAS build, use `eas build --platform ios --profile production`, save the build ID and submit that build with `eas submit --platform ios --id <build-id>`. [Expo iOS submission](https://docs.expo.dev/submit/ios/)
- After processing, assign the build to an internal TestFlight group and install it from the invitation. For external testers, provide beta information and complete TestFlight review where required. Record the tested build number. [TestFlight](https://developer.apple.com/testflight/)
- For public release, select the verified build in App Store Connect, complete screenshots, privacy and review information, then submit the version for App Review. Choose the release timing after approval. Verify the public listing and install it on a reference phone. [App Store submission](https://developer.apple.com/app-store/submitting/)

## Google Play testing and production

- Confirm the Play Console app, Android package ID and Play App Signing settings. For build 5, compare the upload key with `upload-certificate.pem` and use `SensorAtlas-upload.aab`. For a new EAS build, use `eas build --platform android --profile production`. Upload the first bundle through Play Console. For subsequent EAS submissions, grant a dedicated Google service account access to the app and select the intended track in the submission profile. [Expo Android submission](https://docs.expo.dev/submit/android/)
- Release the candidate to internal testing and install it through the tester opt-in link. If the developer account has a closed-testing requirement, complete the current Play Console requirement and request production access. Record the tested version code. [Google Play testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465)
- Complete the listing, Data safety form and content rating against the app being submitted. Promote the tested artifact to the intended track and verify the installed production version. For a subsequent automated upload, use `eas submit --platform android --profile <track-profile> --id <build-id>` with the reviewed profile. [EAS Submit](https://docs.expo.dev/submit/introduction/)

## Updates and corrections

Keep a release record with the app version, platform build identifier, source commit, SDK versions, distribution track, tester results and store links. For a bad build, halt a phased or staged rollout where available, prepare a corrected build with a new build identifier and repeat the affected experiment. Check that a previously saved v1 recording opens after upgrading.

EAS Update is an optional future channel for compatible JavaScript and asset changes. Before enabling it, define runtime versions and separate preview and production channels. Test an update on a signed preview with the same native runtime. A change to native modules or permissions needs a new native build. [Expo runtime versions](https://docs.expo.dev/eas-update/runtime-versions/)
