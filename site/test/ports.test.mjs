import test from 'node:test';
import assert from 'node:assert/strict';
import { createInstrument } from '@anksharskarp/sensor-atlas-core';
import { bluetoothProbe, lineReader, serialProbe } from '../assets/ports.js';
import { captureStream } from '../assets/acquire.js';

const bytes = text => new TextEncoder().encode(text);
const meter = () => createInstrument({ channels: { load: { clock: 'board', unit: 'W', quantity: 'power' } } });

test('assemble split readings, reject malformed and oversized lines and resume at a newline', () => {
  const samples = [];
  let invalid = 0;
  const write = lineReader(s => samples.push(s), () => invalid++);
  write(bytes('1.2,4.5e'));
  write(bytes('-2\r\n\n3,0xff\n4,NaN\n5,\n6,7,8\n7,' + '0'.repeat(8000)));
  write(bytes('4\n8,-9.2\n9,'));
  assert.deepEqual(samples, [{ t: 1.2, value: 0.045 }, { t: 8, value: -9.2 }]);
  assert.equal(invalid, 6);
});

test('closing a serial source preserves the trigger and splits malformed lines and clock resets', async () => {
  let closed = false;
  const readable = new ReadableStream({ start(c) {
    c.enqueue(bytes('1,1\n2,5\n3,bad\n4,8\n0,0\n'));
    c.close();
  } });
  const port = await serialProbe({ async requestPort() {
    return { readable, open: options => assert.equal(options.baudRate, 9600), close() {
      assert.equal(readable.locked, false);
      closed = true;
    } };
  } }, 9600);
  const run = await new Promise(resolve => {
    captureStream(meter(), { port, name: 'Bench', onFinish: resolve,
      trigger: { channel: 'load', edge: 'rising', level: 3, preSamples: 1 } });
  });
  assert.equal(run.trigger.t, 2);
  assert.deepEqual(run.samples.load.map(s => [s.t, s.segment]), [[1, 0], [2, 0], [4, 1], [0, 2]]);
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(closed);
});

test('stop releases a pending serial read', async () => {
  const readable = new ReadableStream();
  const port = await serialProbe({ requestPort: () => ({ readable, open() {}, close() {} }) }, 115200);
  let ends = 0;
  const stop = captureStream(meter(), { port, name: 'Idle', onFinish: () => ends++ });
  stop();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ends, 1);
  assert.equal(readable.locked, false);
});

test('listen for UART notifications and detach on Bluetooth disconnect', async () => {
  const device = new EventTarget();
  const tx = Object.assign(new EventTarget(), { startNotifications: () => {} });
  device.gatt = {
    connected: true, disconnect() { this.connected = false; },
    connect: () => ({ getPrimaryService: service => {
      assert.match(service, /^6e400001-/);
      return { getCharacteristic: key => { assert.match(key, /^6e400003-/); return tx; } };
    } }),
  };
  const port = await bluetoothProbe({ requestDevice: () => device });
  const captures = [];
  captureStream(meter(), { port, name: 'BLE', onFinish: run => captures.push(run) });
  function notify(text) {
    tx.value = new DataView(bytes(text).buffer);
    tx.dispatchEvent(new Event('characteristicvaluechanged'));
  }
  notify('0,4\n1');
  notify(',8\n');
  device.dispatchEvent(new Event('gattserverdisconnected'));
  notify('2,20\n');
  assert.equal(captures.length, 1);
  assert.deepEqual(captures[0].samples.load.map(s => s.value), [4, 8]);
  assert.equal(device.gatt.connected, false);
});

test('explain unavailable APIs and release a GATT connection when setup fails', async () => {
  await assert.rejects(bluetoothProbe(), /Web Bluetooth/);
  await assert.rejects(serialProbe(), /Web Serial/);
  let closed = false;
  await assert.rejects(bluetoothProbe({ requestDevice: () => ({ gatt: {
    connect() { throw new Error('Device busy'); }, disconnect() { closed = true; },
  } }) }), /Device busy/);
  assert.ok(closed);
});
