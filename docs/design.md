# Designing Sensor Atlas

[Open the instrument](https://anksharskarp.github.io/device-sensor-atlas/). Pause the trace, choose **Explore in 3D** and select the copper flywheel. Turn it over. When you close the model, the same sample is still under the cursor.

[![The four parts of the gyroscope laid out from the outer ring to the copper flywheel, with controls for separation and rotation](images/gyroscope-assembly.webp)](https://anksharskarp.github.io/device-sensor-atlas/)

## From the object to the reading

The opening view has three anchors. The title sits at the left edge, the instrument occupies the open field on the right and a single trace spans the bottom. On a phone the trace sits directly under the model. It stays within reach of the thumb while the illustration fills the width.

The mechanical assembly illustrates rotation. The [phone model](sensor-hub.md#try-the-phone-roll-model) supplies the readings. Its y-axis angular velocity drives the trace. Amber marks the part already played. The pale line ahead keeps the next reversal in view. Each vertical tick marks a change of direction. Turning the camera leaves the sample in place.

![The first view, the probe connections and the voltage generator](images/tour.webp)

On a wide screen, scroll slowly from the opening to the probe links. The title clears before the frame crosses the center. The four pieces separate in order, hold briefly, then return to the frame on the left. That leaves the right side clear for the three ways to connect a sensor. Scrolling back reverses the move.

The pale section marks the switch to a signal you can make yourself. Each fine line is a time-shifted copy of the voltage trace. The dark orange edge shows the samples. Set **Square** and **2 Hz**. The interval between rising edges is 0.500 s. **Record signal** carries both settings into the workspace.

## Drawing the mechanism

![Close-up of the rendered flywheel with a machined copper rim, twelve recesses and a marked hub](images/flywheel.webp)

The [renderer](../site/assets/gyroscope.js) revolves a cross section to form each rim. Small changes in the profile cut the bevels, grooves and recessed faces. Long highlights make the metal legible as a surface turns away from the light. The engraved scale and lettering come from a canvas texture.

The [explorer](../site/assets/explorer.js) moves the same canvas into a full-screen dialog. Each part has one center shared by the drawing, its label and its touch target. A tall screen places the parts in a column. Select a label to bring that part to the center. **All parts** restores the layout and keyboard focus. **Reassemble** resets the view.

## Pocket Lab on a phone

![The instrument catalog, phone at the turning point and pendulum comparison on iOS](images/pocket-lab.png)

The opening instrument is playable. Its dial and traces share the same time cursor. Drag across the time bar for a broad move, then tap either step button for a single sample. The two readings stay above the controls so your finger leaves them visible.

Opening **Pendulum motion** keeps the setting and the reading. The surrounding surface changes to paper to make room for adjustments and a report. Amber still means angle and blue still means angular velocity. Each curve has its own vertical scale. The [pendulum guide](pendulum.md) walks through the comparison.

In **Phone roll**, the three sensor rows follow the order of the traces. Tapping a row pauses playback and puts a dot on the selected curve. Its heavier stroke helps distinguish the selection even without color. The white line crosses all three traces at the same time.

**Jump to turning point** pauses at 1.50 s. The next target appears beside the button label. Step one sample ahead and tap **Inspect sample**. The inspector opens on the selected reading. Move either cursor, then tap **Back to playback**. The original reading is still selected.

The hub records twelve channels when all three sensors are available. **Channels** opens the full list on demand, leaving room to inspect a trace. The active channel and unit stay visible. On a device without a gyroscope, **Try simulated phone** leads to the same model without starting collection.

## Editing at the cursor

![The power table, a correction at two seconds and a comparison with the original on iPhone](images/editing.webp)

The [editor](sessions.md#edit-a-saved-recording) opens on the same channel, segment and pair of cursors as the inspector. Its dark graph stays above the numeric fields. While you type, the selection stays put so the change cannot land on a different reading. **Undo** restores the value and both cursor positions. The original stays available for comparison after **Save copy**.

## From playback to inspection

![The phone roll recording with the preview centered on the gyroscope peak at 6 seconds and cursors at 1.52 and 9 seconds](images/inspector.webp)

Move the pointer across the gyroscope or the [recording](workspace.md#inspect-a-recording). The amber dot in the preview marks the nearest sample. Up to eight readings on either side show the shape of the trace at that point. The preview rescales the values locally and spaces the dots by source time. Its height alone tells you little about the size of a change. Read the value and unit beside the time.

The preview draws on two ideas, the nearest point in [Spell UI’s chart](https://spell.sh/docs/chart) and the magnified view in [Aceternity’s lens](https://ui.aceternity.com/components/lens). Sensor Atlas draws the dots from the recording itself. They stay accurate even when the main plot has to fit thousands of readings into a few hundred pixels.

![The same simulated magnetometer on iOS with A at sample 77 and on Android with B at sample 599](images/cursors.webp)

The active cursor has a ring. A uses a solid line and B a dashed one, so you can follow them through a crossing. In Pocket Lab both values sit above your hand. Drag the scale below the plot to advance one sample per tick. On the web each cursor has its own slider with a step button at either end.

On the [Experiments page](https://anksharskarp.github.io/device-sensor-atlas/experiments/), the three short curves each have one point per sample. The playback clock chooses the same index for each marker. **Inspect run** carries the channel and time to cursor A. The browser history entry keeps the index and channel so Back can restore them offline.

## Making room for larger text

![The outer ring, the phone roll timeline and cursor A with keyboard focus on three 390-pixel screens](images/large-text.webp)

These views use a 32 px browser font. The sensor names stack beside their traces and each measurement gets a full row. The time slider has its own space above the signals, so its focus outline stays clear of the next control.

Scroll until only the controls are in view. The trace still plays and **Inspect run** opens the selected sample. Playback pauses once both the model and its controls leave the screen.

In the 3D view, swipe sideways to turn a part and vertically to reach the controls. Selecting a part with the keyboard brings **All parts** into view. Press **Enter** to return to that part’s label.

## Reading at the bench

![The journal pairs a close-up of the flywheel with an entry about two adjacent readings](images/journal.webp)

The [journal](https://anksharskarp.github.io/device-sensor-atlas/journal/) opens with one question from an experiment. In the article, a wider line spacing and a serif face slow the pace. Links bring the reader back to the recording.

On a phone, **Guide index** opens above the article. On a wide screen it stays alongside the text. Search for `offline` to find the workspace guide by a section heading. Use **Copy** on a code example to take the exact commands into a project.

## Type, light and space

| Element | Design choice |
| --- | --- |
| Stage | Use near black `#090a0b` behind the model and graphite `#0c0d0f` behind the workspace. Let the silhouette define the edge. |
| Reading | Use amber `#ffb54e` for the primary signal on dark surfaces. A second trace uses blue `#80d4ff`. Label both quantities and keep their units in view. |
| Text | Use Helvetica Neue or a system sans serif for titles. Set times, scales and changing readings in a fixed-width face or use tabular figures so digits stay put. |
| Spacing | Titles, rules and controls share the same edge. On narrow screens with enlarged text, leave 5% on either side. Keep labels outside the moving parts. |

Change the [shared palette](../packages/react-native/src/tokens.ts) once for the web and native instruments. The [site tokens](../site/assets/tokens.css) define type and page widths. The [opening layout](../site/assets/discover.css) owns the stage proportions.

## Check a change

1. Focus the trace. Press **Home**, then **Right Arrow**. Both values round to 0.377 rad/s. The time must change from 0.00 s to 0.02 s.
2. Open the model, choose a part and use the arrow keys on **Rotation**. Press **Escape**, then **Inspect run**. Cursor A should show 0.02 s. At 50 Hz that is the second acquired sample.
3. Repeat at 320 px wide with the browser font set to 32 px. Check that you can reach every part, see the focused button and return to the same sample. Try landscape as well.
4. Turn on reduced motion. Playback starts paused, the assembly opens directly and the page scrolls normally. Without WebGL, a still view replaces the drawing. Playback and inspection still work.
5. Check the [offline path](workspace.md#work-offline). Hover over the trace, press **Escape** and confirm both endpoints stay put. On a phone, scroll vertically over the plot and check the same interval.

## Design references

Three entries in the Webby archive guided the review. [Vast](https://winners.webbyawards.com/2026/websites-and-mobile-sites/general-desktop-mobile-sites/science/365924/vast) prompted a closer look at the scale of a single object. [Breakthrough Energy](https://winners.webbyawards.com/2024/websites-and-mobile-sites/features-design/best-navigationstructure/284037/breakthrough-energy--the-state-of-the-transition) informed the transition between sections. [NASA’s Jet Propulsion Laboratory](https://winners.webbyawards.com/2023/websites-and-mobile-sites/general-websites-and-mobile-sites/science/249075/nasas-jet-propulsion-laboratory-website) prompted a practical question. Can someone follow the illustration all the way to the underlying observation?
