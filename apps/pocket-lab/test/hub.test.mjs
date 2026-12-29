import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import { channelCsv, parseRun, serializeRun } from "@anksharskarp/sensor-atlas-core";
import { connectHub, createHub, sources, writeVector } from "../src/hub.ts";

const vector = { timestamp: 10, x: 3, y: 4, z: 0 };

test("one run retains every axis, vector length and clock across a disconnect", async () => {
  const lab = createHub(sources);
  const listeners = {};
  const status = {};
  let removed = 0;
  const devices = Object.fromEntries(sources.map(key => [key, {
    isAvailableAsync: async () => true,
    requestPermissionsAsync: async () => ({ granted: true }),
    setUpdateInterval(ms) { assert.equal(ms, 20); },
    addListener(callback) { listeners[key] = callback; return { remove() { removed++; } }; },
  }]));
  const close = connectHub(lab, devices, (key, message) => status[key] = message);
  await setImmediate();
  lab.start("Field trial");
  listeners.field(vector);
  listeners.field(vector);
  listeners.acceleration({ timestamp: 2, x: 0, y: 0, z: -1 });
  listeners.rotation({ timestamp: 3, x: 0, y: -2, z: 0 });
  close();
  close();
  listeners.field({ ...vector, timestamp: 12 });
  assert.equal(removed, 3);
  assert.equal(lab.collecting, false);
  assert.equal(lab.diagnostics("field").outOfOrder, 1);
  assert.equal(lab.readings("field.x").length, 1);
  const run = parseRun(serializeRun(lab.lastRun));
  assert.equal(Object.keys(run.channels).length, 12);
  assert.equal(run.channels.field.unit, "µT");
  assert.equal(run.samples.field[0].value, 5);
  assert.equal(run.samples.acceleration[0].value, 1);
  assert.equal(run.samples["rotation.y"][0].value, -2);
  assert.notEqual(run.channels.field.clock, run.channels.rotation.clock);
  assert.match(channelCsv(run, "field.x"), /0,10,3/);
  assert.equal(status.rotation, "Live");
});

test("skip malformed vectors as a unit and mark the break on all four channels", () => {
  const lab = createHub(["field"]);
  writeVector(lab, "field", vector);
  writeVector(lab, "field", { ...vector, x: NaN });
  writeVector(lab, "field", { ...vector, timestamp: 1 });
  assert.equal(writeVector(lab, "field", { ...vector, z: null }), false);
  writeVector(lab, "field", { ...vector, timestamp: 0 });
  for (const key of Object.keys(lab.channels)) assert.deepEqual(lab.readings(key).map(s => s.segment), [0, 1, 2]);
});

test("partial hardware and cancellation during permission requests", async () => {
  const lab = createHub(sources);
  const status = {};
  let subscribed = false;
  const pending = Promise.withResolvers();
  const close = connectHub(lab, {
    acceleration: { isAvailableAsync: async () => false },
    rotation: { isAvailableAsync: async () => true, requestPermissionsAsync: async () => ({ granted: false }) },
    field: { isAvailableAsync: async () => true, requestPermissionsAsync: () => pending.promise,
      setUpdateInterval() {}, addListener() { subscribed = true; } },
  }, (key, message) => status[key] = message);
  await setImmediate();
  close();
  pending.resolve({ granted: true });
  await setImmediate();
  assert.deepEqual(status, { acceleration: "Unavailable", rotation: "Permission denied" });
  assert.equal(subscribed, false);
});
