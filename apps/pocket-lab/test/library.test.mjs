import assert from "node:assert/strict";
import test from "node:test";
import { createPendulumRun } from "@anksharskarp/sensor-atlas-core";
import { describeRun, findRuns } from "../src/library.ts";
import { manualRun } from "../src/manual.ts";

test("saved runs are searchable by name, channel, quantity and unit without keeping the readings", () => {
  const run = manualRun({ name: "Coil A", quantity: "field", unit: "µT", rows: [{ t: "0", value: "0" }] });
  const coil = describeRun({ name: "coil.json", lastModified: 1 }, run);
  const model = describeRun({ name: "model.json", lastModified: 2 }, createPendulumRun());
  const entries = [coil, model];
  assert.equal(coil.samples, 1);
  assert.equal(coil.preview, undefined);
  assert.ok(model.preview.split(" ").length <= 36 * 4);
  assert.equal(coil.units, "µT");
  assert.deepEqual(findRuns(entries, " COIL ", "Name"), [coil]);
  assert.deepEqual(findRuns(entries, "µT", "Name"), [coil]);
  assert.deepEqual(findRuns(entries, "rotation", "Name"), [model]);
  assert.deepEqual(findRuns(entries, "angularvelocity", "Name"), [model]);
  assert.deepEqual(findRuns(entries, "", "Newest"), [model, coil]);
  assert.deepEqual(findRuns([model, coil], "", "Name"), [coil, model]);
  assert.deepEqual(entries, [coil, model]);
});

test("a library preview follows source time and stops at a break in collection", () => {
  const run = manualRun({ name: "Light gate", quantity: "voltage", unit: "V", rows: [
    { t: "10", value: "0" }, { t: "11", value: "4" }, { t: "14", value: "0" },
  ] });
  const voltage = [...run.samples.voltage, { t: 0, value: 100, segment: 1 }];
  const entry = describeRun({ name: "pulse.json", lastModified: 2 }, { ...run, samples: { voltage } });
  assert.equal(entry.preview, "0,30 20,2 80,30");
  assert.equal(entry.samples, 4);
  assert.equal(describeRun({ name: "bad.json" }).preview, undefined);
});

test("an unreadable recording remains listed with an unknown sample count", () => {
  const entry = describeRun({ name: "damaged.json", lastModified: null });
  assert.equal(entry.samples, null);
  assert.deepEqual(findRuns([entry], "damaged", "Newest"), [entry]);
});
