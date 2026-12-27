A voltage probe reports 3 V, 5 V and 7 V one second apart. How much area should appear under the graph? The two trapezoids give 4 V·s and 6 V·s. A straight line through the points rises by 2 V/s.

I tried splitting the second reading immediately after its comma. One chunk of bytes ended in `1,` and the next began with `5`. Parsing each chunk separately would either lose a point or invent a zero.

The serial and Bluetooth UART readers now hold characters until a newline arrives. They keep the timestamp from the board. In the browser test the two chunks produced the expected integral of 10 V·s and slope of 2 V/s.

There is a different trap when the middle line really is invalid. Removing it and joining the other two points would still give 10 V·s. That answer assumes the signal continued along a straight line through a gap. The reader starts a new segment instead. The test checks segment boundaries as well as the numbers.
