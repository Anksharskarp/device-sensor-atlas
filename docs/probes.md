# Connect a probe

In the [workspace](workspace.md), choose **New experiment → Collect or enter data**. Pick your source, name the measurement, give its unit and identify the clock. Only select a port or device you recognize. Keep the tab in the foreground. Stopping a capture releases the connection.

## USB serial

Choose **USB serial** and match the baud rate to your device. A browser with [Web Serial](https://developer.chrome.com/docs/capabilities/serial) on HTTPS or localhost shows a port picker. Close other serial monitors before opening the port.

The [analog probe sketch](../examples/analog-probe/analog-probe.ino) reads A0 on Arduino boards that provide this analog input. Use the board's own instructions for connecting a compatible analog sensor. Select 115200 baud, quantity **analog input**, unit **counts** and clock **board uptime**. The sketch reports raw [ADC readings](https://docs.arduino.cc/language-reference/en/functions/analog-io/analogRead/) against [board time](https://docs.arduino.cc/language-reference/en/functions/time/millis/) in seconds. The readings need a calibration before you can interpret them as volts or another physical quantity.

## Bluetooth UART

Choose **Bluetooth UART** in a browser with [Web Bluetooth](https://developer.chrome.com/docs/capabilities/bluetooth). Select a peripheral advertising the [Nordic UART Service](https://github.com/nrfconnect/sdk-nrf/blob/main/doc/nrf/libraries/bluetooth/services/nus.rst). The workspace listens for TX notifications. Devices with other services or proprietary protocols need a compatible bridge.

## Reading format

Both direct inputs expect two decimal numbers per line, time in seconds followed by the reading. End each line with LF or CRLF. Omit the header. A line can span several packets.

```text
0,3
1,5
2,7
```

Use quantity **voltage** and unit **V** for this example. Start immediately and stop after the third line. **Linear fit** gives a slope of 2 V/s and **Integral** gives 10 V·s. A malformed line, a line longer than 512 characters or a clock moving backwards starts a new segment. Equal timestamps are rejected. A partial last line is discarded on disconnect.

## WebSocket and phones

For Pocket Lab or a browser without the direct APIs, choose **External probe** on the phone or **WebSocket probe** in the workspace. Enter the address of a server sending [timestamped JSON](integration.md#numeric-websocket-frames). Try the [meter example](power.md) with a known load. A secure page can require `wss://`. The USB and Bluetooth pickers are browser features.
