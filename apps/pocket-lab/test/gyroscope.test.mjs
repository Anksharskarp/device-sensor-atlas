import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate } from "node:timers/promises";
import { createInstrument } from "@anksharskarp/sensor-atlas-core";
import { connectGyroscope } from "../src/gyroscope.ts";

function setup() {
  const c = { clock: "phone", quantity: "angularVelocity", unit: "rad/s" };
  const instrument = createInstrument({ channels: { x: c, y: c, z: c } });
  let callback;
  let removed = 0;
  const sensor = {
    async isAvailableAsync() { return true; },
    async requestPermissionsAsync() { return { granted: true }; },
    setUpdateInterval(ms) { assert.equal(ms, 20); },
    addListener(fn) { callback = fn; return { remove() { removed++; } }; },
  };
  return { instrument, sensor, send: s => callback(s), removed: () => removed };
}

test("the gyro recipe keeps source seconds and closes all axes on disconnect", async () => {
  const source = setup();
  const stop = connectGyroscope(source.sensor, source.instrument, assert.fail);
  await setImmediate();
  source.send({ timestamp: 20.5, x: -1, y: 0, z: 2 });
  assert.deepEqual(source.instrument.readings("z"), [{ t: 20.5, value: 2, segment: 0 }]);
  stop();
  stop();
  assert.equal(source.removed(), 1);
  assert.equal(source.instrument.diagnostics("y").segment, 1);
});

test("leaving before permission resolves prevents a late subscription", async () => {
  const source = setup();
  let resolve;
  source.sensor.requestPermissionsAsync = () => new Promise(done => { resolve = done; });
  source.sensor.addListener = assert.fail;
  const stop = connectGyroscope(source.sensor, source.instrument, assert.fail);
  await setImmediate();
  stop();
  resolve({ granted: true });
  await setImmediate();
});

test("a damaged vector cannot partly update the gyro or trigger across missing motion", async () => {
  const source = setup();
  const stop = connectGyroscope(source.sensor, source.instrument, assert.fail);
  await setImmediate();
  source.instrument.arm({ channel: "x", level: 0, edge: "rising" });
  source.send({ timestamp: 4, x: -1, y: 0, z: 1 });
  source.send({ timestamp: 5, x: 1, y: 0, z: NaN });
  source.send({ timestamp: Infinity, x: 1, y: 0, z: 0 });
  source.send({ timestamp: 6, x: 1, y: 0, z: 0 });
  assert.equal(source.instrument.collecting, false);
  for (const key of ["x", "y", "z"]) {
    assert.deepEqual(source.instrument.readings(key).map(s => [s.t, s.segment]), [[4, 0], [6, 1]]);
  }
  stop();
});

test("an unavailable gyro or refused permission does not start a listener", async () => {
  for (const available of [false, true]) {
    const source = setup();
    source.sensor.isAvailableAsync = async () => available;
    source.sensor.requestPermissionsAsync = available ? async () => ({ granted: false }) : assert.fail;
    source.sensor.addListener = assert.fail;
    let message;
    const stop = connectGyroscope(source.sensor, source.instrument, error => { message = error; });
    await setImmediate();
    assert.match(message, available ? /permission/ : /no gyroscope/);
    stop();
  }
});
