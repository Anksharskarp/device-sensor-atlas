import assert from 'node:assert/strict';
import test from 'node:test';
import { createInstrument, parseRun, serializeRun, channelCsv } from '@anksharskarp/sensor-atlas-core';
import { bindSocket } from '@anksharskarp/sensor-atlas-core/websocket';
import { captureStream, manualReadings, motionChannels } from '../assets/acquire.js';

test('manual entry restores channel CSV without joining clock segments or turning blank cells into zero', () => {
  const samples = manualReadings('segment,time_s,value\r\n0,10,1\r\n0,11,0\r\n2,0,-3.5\r\n');
  assert.deepEqual(samples, [
    { segment: 0, t: 10, value: 1 }, { segment: 0, t: 11, value: 0 }, { segment: 2, t: 0, value: -3.5 },
  ]);
  assert.deepEqual(manualReadings(channelCsv({ samples: { load: samples } }, 'load')), samples);
  assert.deepEqual(manualReadings('1\t2e-3'), [{ segment: 0, t: 1, value: 0.002 }]);
  for (const invalid of [' ', '1,', '1,  ', ',5', '1,Infinity', '1,0xff', '0,1\n0,2', '1,2,3', 'segment,time_s,value\n1,0,2\n0,2,3']) {
    assert.throws(() => manualReadings(invalid), Error, invalid);
  }
});

test('stopping an armed stream discards the preview until there is a crossing', { timeout: 2000 }, async t => {
  const motion = new EventTarget();
  const lab = createInstrument({ channels: motionChannels });
  const finished = [];
  const preview = await new Promise(resolve => {
    const stop = captureStream(lab, {
      motion, name: 'Tilt', trigger: { channel: 'acceleration.x', edge: 'falling', level: 0 },
      onUpdate(run, status) { resolve({ run, status }); stop(); },
      onFinish: (run, status) => finished.push({ run, status }),
    });
    t.after(() => stop());
    const event = new Event('devicemotion');
    event.accelerationIncludingGravity = { x: 2 };
    motion.dispatchEvent(event);
  });
  assert.equal(preview.run.samples['acceleration.x'][0].value, 2);
  assert.match(preview.status, /Armed/);
  assert.deepEqual(finished, [{ run: null, status: 'Stopped · No crossing' }]);
});

test('a motion trigger keeps the other axes at the crossing and leaves gaps in interrupted channels', () => {
  const motion = new EventTarget();
  const lab = createInstrument({ channels: motionChannels });
  const finished = [];
  const stop = captureStream(lab, {
    motion, name: 'Rotation', trigger: { channel: 'rotation.beta', edge: 'rising', level: 5, preSamples: 1 },
    onFinish: run => finished.push(run),
  });
  function frame(ms, x, beta) {
    const event = new Event('devicemotion');
    Object.defineProperty(event, 'timeStamp', { value: ms });
    event.accelerationIncludingGravity = { x, y: 0, z: 9.8 };
    event.rotationRate = { beta };
    motion.dispatchEvent(event);
  }
  frame(1000, -1, -10);
  frame(1100, 0, 5);
  frame(1200, null, 7);
  frame(1250, 1, 9);
  stop();
  frame(1500, 5, 13);
  stop();
  assert.equal(finished.length, 1);
  const run = parseRun(serializeRun(finished[0]));
  assert.equal(run.trigger.t, 1.1);
  assert.deepEqual(run.samples['rotation.beta'].map(s => s.value), [-10, 5, 7, 9]);
  assert.equal(run.channels['rotation.beta'].unit, '°/s');
  assert.equal(run.channels['acceleration.x'].timestampKind, 'receipt');
  assert.deepEqual(run.samples['acceleration.x'], [
    { t: 1.1, value: 0, segment: 0 }, { t: 1.25, value: 1, segment: 1 },
  ]);
});

test('closing a probe keeps every recorded reading beyond the live window and reports rejected frames', () => {
  const socket = new EventTarget();
  socket.close = () => socket.dispatchEvent(new Event('close'));
  const lab = createInstrument({ historySize: 2, channels: { load: { quantity: 'power', unit: 'W', clock: 'meter' } } });
  const finished = [];
  const stop = captureStream(lab, { name: 'Load', socket, bindSocket,
    onFinish: (run, status) => finished.push({ run, status }) });
  socket.dispatchEvent(new Event('open'));
  const send = data => socket.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(data) }));
  send([{ t: 0, value: 0 }, { t: 1, value: 60 }, { t: 1, value: 20 }]);
  send({ t: 2, value: null });
  send({ t: 3, value: 30 });
  socket.close();
  send({ t: 4, value: 50 });
  stop();
  assert.equal(finished.length, 1);
  assert.match(finished[0].status, /1 invalid/);
  assert.match(finished[0].status, /1 out of order/);
  assert.deepEqual(finished[0].run.samples.load, [
    { t: 0, value: 0, segment: 0 }, { t: 1, value: 60, segment: 0 }, { t: 3, value: 30, segment: 1 },
  ]);
});
