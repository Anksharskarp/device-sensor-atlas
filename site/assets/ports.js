const service = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
const tx = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';
const decimal = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;

// Serial reads and BLE notifications can split a line at any byte.
export function lineReader(sample, invalid) {
  const decoder = new TextDecoder();
  let line = '';
  let overflow = false;
  return bytes => {
    for (const char of decoder.decode(bytes, { stream: true })) {
      if (char !== '\n') {
        if (line.length < 512) line += char;
        else overflow = true;
        continue;
      }
      const fields = line.split(',').map(s => s.trim());
      if (overflow || fields.length !== 2 || !fields.every(s => decimal.test(s) && Number.isFinite(Number(s)))) {
        invalid();
      } else {
        sample({ t: Number(fields[0]), value: Number(fields[1]) });
      }
      line = '';
      overflow = false;
    }
  };
}

export async function serialProbe(serial, baudRate) {
  if (!serial) throw new Error('Web Serial is unavailable here. Use a supported browser on HTTPS or a WebSocket bridge.');
  const port = await serial.requestPort();
  await port.open({ baudRate });
  if (!port.readable) {
    await port.close();
    throw new Error('The selected serial port is not readable.');
  }
  const reader = port.readable.getReader();
  let closed = false;
  let reading;
  return {
    start(sample, invalid, finish) {
      const receive = lineReader(sample, invalid);
      reading = (async () => {
        while (!closed) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!closed) receive(value);
        }
      })();
      reading.then(() => finish('Serial port closed'), () => finish('Serial connection interrupted'));
    },
    async close() {
      if (closed) return;
      closed = true;
      try {
        await reader.cancel();
        await reading;
      } finally {
        reader.releaseLock();
        await port.close();
      }
    },
  };
}

export async function bluetoothProbe(bluetooth) {
  if (!bluetooth) throw new Error('Web Bluetooth is unavailable here. Use a supported browser on HTTPS or a WebSocket bridge.');
  const device = await bluetooth.requestDevice({ filters: [{ services: [service] }] });
  let characteristic, receive, disconnect;
  try {
    const server = await device.gatt.connect();
    const uart = await server.getPrimaryService(service);
    characteristic = await uart.getCharacteristic(tx);
    await characteristic.startNotifications();
  } catch (error) {
    device.gatt?.disconnect();
    throw error;
  }
  return {
    start(sample, invalid, finish) {
      const read = lineReader(sample, invalid);
      receive = event => read(event.target.value);
      disconnect = () => finish('Bluetooth probe disconnected');
      characteristic.addEventListener('characteristicvaluechanged', receive);
      device.addEventListener('gattserverdisconnected', disconnect);
    },
    async close() {
      if (receive) characteristic.removeEventListener('characteristicvaluechanged', receive);
      if (disconnect) device.removeEventListener('gattserverdisconnected', disconnect);
      if (device.gatt.connected) device.gatt.disconnect();
    },
  };
}
