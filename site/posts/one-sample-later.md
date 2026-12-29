Pause the [gyroscope](../../) at the beginning of the trace. Move forward one sample with the right arrow. Both readings round to 0.377 rad/s. How can you tell whether the inspector opened at the right one?

The phone rolls once every six seconds. Close to level its angular velocity barely changes from one sample to the next. The two readings differ by about 0.000083 rad/s. The same values appear again on the return trip.

The [inspector link](../../workbench/inspect/?example=motion&channel=rotation.y&at=0.02) carries the channel and the sample time. Cursor A lands on the reading at 0.02 s. Move it back one step to compare the full values.

Try [turning the flywheel](../../docs/design/) before opening the inspector. The model pauses at the selected sample. Rotating a part changes the view while the time stays at 0.02 s.

The drawing can skip a frame on a slow display. The recording always has 601 readings per channel, including the endpoints at 0 and 12 seconds. You can check the time against the same row in the exported CSV.
