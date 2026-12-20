A light gate reports 0 V at 10 seconds, 4 V at 12 and 13 seconds, then 0 V at 17 seconds. How long was the signal above 2 V?

Counting from the first high reading to the last gives just one second. Holding each reading until the next gives five. Both answers depend on when the probe happened to send a sample.

For a signal that ramps between readings, the rising edge crosses halfway from 10 to 12 seconds. The falling edge takes twice as long to traverse the same voltage range. Its midpoint comes at 15 seconds. That gives four seconds above the threshold.

Try removing the first reading with cursor A in the [light gate model](../../workbench/inspect/?example=gate). The four-second pass disappears from the count. We know the signal was high at 12 seconds, but we can no longer say when it rose. The same rule keeps a disconnect from silently adding time to a pulse.
