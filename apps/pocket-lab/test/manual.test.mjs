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

test("CSV inspection preserves the clock reset and the separate hand-entered draft", () => {
  const entry = { ...draft, source: "csv", csv: "segment,time_s,value\n0,0,1\n0,1,3\n1,0,0", clock: " bench " };
  const run = manualRun(entry);
  assert.equal(run.channels.voltage.clock, "bench");
  assert.equal(channelCsv(run, "voltage"), "segment,time_s,value\r\n0,0,1\r\n0,1,3\r\n1,0,0\r\n");
  assert.deepEqual(manualRun({ ...entry, source: "rows" }), manualRun(draft));
  assert.throws(() => manualRun({ ...entry, csv: "time_s,value\n" }), /reading/);
  assert.throws(() => manualRun({ ...entry, csv: "time_s,value\n1,\n" }), /Line 2/);
});

test("a selected file takes precedence over pasted rows until it is removed", () => {
  const entry = { ...draft, source: "csv", clock: " ", csv: "time_s,value\n0,3", file: { name: "gate.csv", text: "time_s,value\n0,7" } };
  const run = parseRun(serializeRun(manualRun(entry)));
  assert.equal(run.channels.voltage.clock, "csv");
  assert.equal(run.samples.voltage[0].value, 7);
  assert.equal(manualRun({ ...entry, file: undefined }).samples.voltage[0].value, 3);
});
