import assert from "node:assert/strict";
import test from "node:test";
import { channelCsv, parseChannelCsv, parseRun } from "../dist/index.js";
import { readFileSync } from "node:fs";

test("a channel survives spreadsheet quoting, a byte order mark and a restarted clock", () => {
  const run = parseRun(readFileSync(new URL("./fixtures/reset-v1.json", import.meta.url), "utf8"));
  const csv = channelCsv(run, "voltage").replace(/[^,\r\n]+/g, '"$&"');
  assert.deepEqual(parseChannelCsv("\uFEFF" + csv), run.samples.voltage);
  assert.deepEqual(parseChannelCsv(channelCsv(run, "current")), []);
  assert.deepEqual(parseChannelCsv("time_s,value\n -1, 3.0\n\n1,+2e-1"), [
    { segment: 0, t: -1, value: 3 }, { segment: 0, t: 1, value: 0.2 },
  ]);
});

test("malformed channels identify the first bad row without silently filling cells", () => {
  for (const header of ["time_ms,value", "value,time_s", "time_s,value,notes", "0,3", ""]) {
    assert.throws(() => parseChannelCsv(header + "\n0,2"), /header/);
  }
  for (const row of ["1,2,", "1,2,0xFF", "1,2,1e309", "1,2,0,0", "1,2", "1,2,\"2", "1,2,=1+1",
    "1,0,5", "1,-1,6", "0,2,4", "-1,2,3", "1.1,2,3", "9007199254740992,2,3", ",1,3"]) {
    assert.throws(() => parseChannelCsv("segment,time_s,value\n1,0,5\n\n" + row), /Line 4/);
  }
});
