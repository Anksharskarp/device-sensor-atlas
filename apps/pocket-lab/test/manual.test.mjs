import assert from "node:assert/strict";
import test from "node:test";
import { channelCsv, integrateInterval, parseRun, serializeRun } from "@anksharskarp/sensor-atlas-core";
import { manualRun } from "../src/manual.ts";

const draft = {
  name: " Bench A ", quantity: " voltage ", unit: " V ",
  rows: [{ t: "-1", value: "0" }, { t: "0.5", value: "2e0" }, { t: "2", value: "-2" }],
};

test("manual entries keep their signed values, times and units when reopened", () => {
  const run = parseRun(serializeRun(manualRun(draft)));
  assert.equal(run.name, "Bench A");
  assert.deepEqual(run.channels.voltage, { quantity: "voltage", unit: "V", clock: "manual" });
  assert.equal(channelCsv(run, "voltage"), "segment,time_s,value\r\n0,-1,0\r\n0,0.5,2\r\n0,2,-2\r\n");
  assert.equal(integrateInterval(run.samples.voltage, 0, -1, 2, { interpolation: "linear" }).area, 1.5);
});

test("an incomplete, malformed or out-of-order row blocks the entire table", () => {
  for (const field of ["name", "quantity", "unit"]) assert.throws(() => manualRun({ ...draft, [field]: " " }));
  assert.throws(() => manualRun({ ...draft, rows: [] }));
  for (const row of [{ t: "", value: "0" }, { t: "1", value: " " }, { t: "1", value: "0x10" },
    { t: "1", value: "1e999" }, { t: "0.5", value: "3" }, { t: "-1", value: "3" }]) {
    assert.throws(() => manualRun({ ...draft, rows: [...draft.rows.slice(0, 2), row] }), /Row 3/);
  }
});
