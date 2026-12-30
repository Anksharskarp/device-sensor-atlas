# Sensor Atlas privacy policy

Effective December 29, 2026. William Zhang maintains the Sensor Atlas mobile app (Pocket Lab) and its browser workspace.

## What stays on your device

Pocket Lab works without an account. It has no advertising or analytics service. It does not upload your experiments to the developer. The app reads motion and magnetic field sensors when you use a matching instrument. You can decline motion access and still run the simulations, enter readings and inspect files.

While the app is open, it can hold unsaved readings and your manual entry draft, including pasted or selected CSV data in memory. A saved session includes its name, channel descriptions, units, clocks, times, values, recording segments and any trigger. Pocket Lab stores saved runs in the app's files on the device. It stops sensor collection and disconnects probes when it goes into the background.

The browser workspace saves runs, notes, markers and comparison settings in the current browser's site data. It does not sync them to another device. For [offline access](workspace.md#work-offline), the browser caches public pages, guides and simulations separately from your recordings.

## When data leaves the device

- Using USB serial or Bluetooth UART in the browser reads from a device you select in the system picker. Connecting by WebSocket contacts the server address you enter. That server receives connection information, including your IP address and any information in the URL. Pocket Lab receives readings from the connection. It does not send your saved runs to the probe. Use a trusted server and prefer an encrypted `wss://` connection.
- Importing a file uses your system's document picker. Pocket Lab copies an imported JSON session to its library. To keep a CSV recording, tap **Save run** after you inspect it. Sharing a JSON or CSV file sends the selected data to the destination you choose. Import and export can leave temporary files in the app cache. Your file provider, device backups and sharing destination have their own retention settings.
- Opening the website, this policy or the [support page](support.md) contacts GitHub Pages. [GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) explains how GitHub processes visits and public posts.

## Remove data or change access

Open **Saved runs**, choose a run and tap **Archive run**. Under **Archived**, open it and choose **Delete permanently**. Confirm to delete the local session. Archiving alone keeps a copy. To remove all app files, including the cache, clear Pocket Lab's app data or delete the app and its data. Copies in backups, downloads or other apps must be removed separately.

In the browser, delete a run in **Run library** or clear the site's stored data. You can revoke motion access in device or browser settings. Export any recordings you want to keep before clearing data.

For privacy questions, email William Zhang at [aerialconnection98@gmail.com](mailto:aerialconnection98@gmail.com). For help with an experiment, visit [Sensor Atlas support](support.md). Keep private readings and connection details out of public issues.
