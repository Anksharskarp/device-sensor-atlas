# Distributing Pocket Lab

Pocket Lab is the Expo app in [apps/pocket-lab](../apps/pocket-lab). The SDK CI job exports JavaScript bundles for iOS and Android. Installing Pocket Lab on a tester’s phone requires a native build and signing credentials. This guide starts at the handoff from the bundle check to a maintainer preparing that build.

## Prepare a build candidate

1. Review [app.json](../apps/pocket-lab/app.json) with William. Both platform identifiers currently read `org.sensoratlas.pocketlab`. Verify ownership and the intended Expo, Apple and Google accounts before registering the identifiers or creating store records. Choose a user-facing app version and unique iOS build number and Android version code.
2. Start from a clean candidate commit. Run `npm ci`, `npm run build` and `npm run check:packages` at the repository root. Record the source commit, SDK versions and Expo version. Inspect the requested permissions, motion explanation and file sharing behavior. Prepare the store descriptions, support contact, privacy disclosures and screenshots from the actual app.
3. From `apps/pocket-lab`, run `npx expo install --check`. Link the approved project with `eas init` and review the resulting project ID before committing. [eas.json](../apps/pocket-lab/eas.json) uses internal distribution for preview and store distribution with automatic build increments for production. Check the remote build numbers before the first store build. Keep signing and submission keys in the platform credential services. [EAS project setup](https://docs.expo.dev/build/setup/) · [Remote versioning](https://docs.expo.dev/build-reference/app-versions/)
4. The [app manifest](../apps/pocket-lab/package.json) runs `eas-build-post-install` to compile both SDKs before Metro resolves their `dist` exports. Rehearse with `npm ci` followed by `npm run eas-build-post-install -w pocket-lab` at the root of a fresh checkout. Verify the hook in the build log and record the EAS CLI version and build IDs. [EAS monorepo builds](https://docs.expo.dev/build-reference/build-with-monorepos/) · [Build hooks](https://docs.expo.dev/build-reference/npm-hooks/)

## Store listing

| Field | Candidate |
| --- | --- |
| App Store name | Sensor Atlas |
| Home screen name | Sensor Atlas |
| Subtitle | Record and compare motion |
| Short description | Record sensors, replay experiments and inspect individual measurements. |
| Category | Education |
| Support | [Pocket Lab support](https://anksharskarp.github.io/device-sensor-atlas/docs/support/) |
| Privacy | [Pocket Lab privacy policy](https://anksharskarp.github.io/device-sensor-atlas/docs/privacy/) |

**Description**

Change the length of a simulated pendulum and watch the angle and rotation traces move together. Measure the period, then repeat the experiment with your phone's gyroscope.

Record acceleration, rotation and magnetic field together on supported devices. Enter readings by hand or connect a compatible WebSocket probe. Use two cursors to inspect individual samples, time a pulse, fit a line or calculate energy from a wattmeter.

Save runs on the device, find them by name or unit and align two traces at the same event. Compare periods or average readings, then share a complete session as JSON or one channel as CSV. The built-in experiments work offline without an account.

**Reviewer walkthrough**

Open **Phone roll** and tap **Jump to turning point**. Check for 0.00 rad/s at 1.50 s and −0.01 rad/s one sample later. The simulation uses no phone sensors. **Sensor hub** starts physical readings only after **Connect sensors**.

Return to **Instruments**. On the opening screen, advance one sample. Tap **Pendulum motion** and check that the time still reads 0.02 s. Play the simulation and save it. Increase the length twice. Expect a period near 1.914 s. Save that run too. In **Saved runs**, open the 0.8 m run, tap **Compare** and select the 0.9 m run. Check for +0.109 s. In **Power meter**, inspect the example with the full interval for 1.250 Wh. No account or external hardware is needed for these steps.

**Assets and disclosures**

- Use the [opaque iOS icon](../apps/pocket-lab/assets/icon.png) and [adaptive foreground](../apps/pocket-lab/assets/foreground.png) on the configured dark background. Capture the catalog, playback, cursors and table on a clean installation. Use original screenshots with sample data. Prepare a 512 × 512 Play icon and 1024 × 500 feature graphic. [Apple screenshot sizes](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/) · [Google Play preview assets](https://support.google.com/googleplay/android-developer/answer/9866151)
- Verify both public links from inside the app. Confirm the developer name, support contact and privacy contact in the store account. Check the final binary and its SDKs against the [privacy policy](privacy.md) before completing the store forms. Include file imports, user-directed sharing, local network access and any future telemetry in the review. [Apple review guidelines](https://developer.apple.com/app-store/review/guidelines/) · [Google Play user data policy](https://support.google.com/googleplay/android-developer/answer/10144311)

## Put a preview on phones

Run the following from the app directory under the approved Expo account. The Android preview produces an APK. For iOS ad hoc distribution, register the test devices and use a provisioning profile that includes them. Share the build link with the test group. [EAS internal distribution](https://docs.expo.dev/build/internal-distribution/)

```sh
eas build --platform android --profile preview
eas build --platform ios --profile preview
```

On each phone, try motion permission denial and retry, record a short swing, disconnect a probe during collection and reopen the captured run offline. Export the JSON and inspect it on a second device. Record the phone, OS, build ID and result against the [field trial](roadmap.md#field-trials-and-beta). Use a model run for a reproducible calculation and a physical recording for the hardware check.

## Apple TestFlight and App Store

- Confirm Apple Developer Program access, the App Store Connect app record, bundle ID and signing credentials. Build with `eas build --platform ios --profile production`. Save the build ID and submit that specific build with `eas submit --platform ios --id <build-id>`. [Expo iOS submission](https://docs.expo.dev/submit/ios/)
- After processing, assign the build to an internal TestFlight group and install it from the invitation. For external testers, provide beta information and complete TestFlight review where required. Record the tested build number. [TestFlight](https://developer.apple.com/testflight/)
- For public release, select the verified build in App Store Connect, complete screenshots, privacy and review information, then submit the version for App Review. Choose the release timing after approval. Verify the public listing and install it on a reference phone. [App Store submission](https://developer.apple.com/app-store/submitting/)

## Google Play testing and production

- Create the Play Console app, confirm the Android package ID and configure Play App Signing and the upload key. Build a store AAB using `eas build --platform android --profile production`. For the first upload, use Play Console manually. For subsequent EAS submissions, grant a dedicated Google service account access to the app and select the intended track in the submission profile. [Expo Android submission](https://docs.expo.dev/submit/android/)
- Release the candidate to internal testing and install it through the tester opt-in link. If the developer account has a closed-testing requirement, complete the current Play Console requirement and request production access. Record the tested version code. [Google Play testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465)
- Complete the listing, Data safety form and content rating against the app being submitted. Promote the tested artifact to the intended track and verify the installed production version. For a subsequent automated upload, use `eas submit --platform android --profile <track-profile> --id <build-id>` with the reviewed profile. [EAS Submit](https://docs.expo.dev/submit/introduction/)

## Updates and corrections

Keep a release record with the app version, platform build identifier, source commit, SDK versions, distribution track, tester results and store links. For a bad build, halt a phased or staged rollout where available, prepare a corrected build with a new build identifier and repeat the affected experiment. Check that a previously saved v1 recording opens after upgrading.

EAS Update is an optional future channel for compatible JavaScript and asset changes. Before enabling it, define runtime versions and separate preview and production channels. Test an update on a signed preview with the same native runtime. A change to native modules or permissions needs a new native build. [Expo runtime versions](https://docs.expo.dev/eas-update/runtime-versions/)
