A probe reports 0 V at 10 seconds, sends an unreadable message and then reports 2 V at 11 seconds. A trigger set to rise through 1 V used to start recording at 11 seconds.

The probe could have been unplugged and replaced in the meantime. A line joining the two points would put a precise crossing on a graph where the only evidence is a broken message.

The browser recorder already split the trace. The phone counted bad messages and kept going. We moved that decision into the [WebSocket adapter](../../docs/integration/#numeric-websocket-frames) so the two instruments agree. The first bad frame after a reading ends the segment. Further errors increase the rejection count without adding empty segments.

To check the recovery, the test sends another broken batch, restarts the clock at zero and sends 0 V followed by 1 V. The trigger fires at one second on the new clock. Only those last two samples enter the recording.

The same question comes up inside a gyroscope. If the third axis is missing, writing the first two can put the three graphs out of step. The phone now checks the time and all three axes before it writes any of them.
