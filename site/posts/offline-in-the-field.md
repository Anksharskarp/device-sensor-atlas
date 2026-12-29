I saved a pendulum run, disconnected the browser and opened the library in another tab. The graph came back. When I cleared just the HTTP cache and tried again, the browser showed a connection error. The recording was still in the library, but I had lost the page that could read it.

The [workspace](../../workspace/) now downloads a copy of the instruments, models and guides on its first visit. A [service worker](https://web.dev/articles/service-worker-lifecycle) checks each file against the build before the workspace displays **Ready offline**. The recordings stay in their own database.

I repeated the test in Chromium. The saved run reopened with the same 1.81 s period. I could also open the load cycle for the first time offline and measure 1.25 Wh.

[![Load cycle over 120 seconds with 1.25 Wh on the energy meter and Ready offline in the footer](../../docs/images/offline.png)](../../docs/images/offline.png)

To check the next update, I served a damaged copy of the load model during a recording. The browser kept the working version. A valid replacement waited for the tab to close. When I reopened the library offline, I could read both the earlier run and the one I had saved during the update.
