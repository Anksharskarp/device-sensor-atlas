import type { Reading, Run, Sample } from "./types.js";
import { isSample } from "./validation.js";

export type RunEdit =
  | { kind: "replace"; at: Reading; sample: Sample }
  | { kind: "insert"; segment: number; sample: Sample }
  | { kind: "trim" | "exclude"; a: Reading; b: Reading }
  | { kind: "calibrate"; gain: number; offset: number };

function change(trace: readonly Reading[], edit: RunEdit): Reading[] {
  function index(reading: Reading) {
    const i = trace.indexOf(reading);
    if (i < 0) throw new RangeError("Select a reading from the current channel.");
    return i;
  }
  switch (edit.kind) {
    case "replace":
    case "insert": {
      if (!isSample(edit.sample)) throw new RangeError("Enter a finite time and value.");
      const { t, value } = edit.sample;
      const insert = edit.kind === "insert";
      const i = insert ? trace.findIndex(s => s.segment === edit.segment) : index(edit.at);
      if (i < 0) throw new RangeError("Choose an existing segment.");
      const segment = trace[i].segment;
      let pos = i;
      if (insert) while (trace[pos]?.segment === segment && trace[pos].t < t) pos++;
      const before = trace[pos - 1];
      const after = trace[insert ? pos : pos + 1];
      if ((before?.segment === segment && t <= before.t) || (after?.segment === segment && t >= after.t)) {
        throw new RangeError(insert ? "That time already has a reading." : "Keep the time between its neighbors.");
      }
      const result = trace.slice();
      result.splice(pos, insert ? 0 : 1, { segment, t, value });
      return result;
    }
    case "trim":
    case "exclude": {
      const a = index(edit.a), b = index(edit.b);
      if (edit.a.segment !== edit.b.segment) throw new RangeError("Choose both readings in one segment.");
      const start = Math.min(a, b), end = Math.max(a, b) + 1;
      if (edit.kind === "trim") return trace.slice(start, end);
      if (end - start === trace.length) throw new RangeError("Keep at least one reading in this channel.");
      const result = trace.slice(0, start);
      // Carry a new segment forward only until the next unused number.
      let minimum = trace[start - 1]?.segment === edit.a.segment ? edit.a.segment + 1 : 0;
      for (let i = end; i < trace.length; i++) {
        const s = trace[i];
        if (i > end && s.segment !== trace[i - 1].segment) minimum++;
        minimum = Math.max(s.segment, minimum);
        if (!Number.isSafeInteger(minimum)) throw new RangeError("No segment number is available for this gap.");
        result.push(s.segment === minimum ? s : { ...s, segment: minimum });
      }
      return result;
    }
    case "calibrate": {
      const { gain, offset } = edit;
      if (!Number.isFinite(gain) || !gain || !Number.isFinite(offset)) {
        throw new RangeError("Enter a nonzero gain and a finite offset.");
      }
      return trace.map(s => {
        const value = s.value * gain + offset;
        if (!Number.isFinite(value)) throw new RangeError("Reduce the gain or offset to keep every value finite.");
        return { ...s, value };
      });
    }
    default: throw new RangeError("Unknown edit.");
  }
}

/** Return a new run. Use readings from the input run to identify the exact samples to edit. */
export function editRun<K extends string>(run: Run<K>, key: K, edit: RunEdit): Run<K> {
  if (!Object.hasOwn(run.samples, key) || !run.samples[key].length) throw new RangeError("Choose a populated channel.");
  const samples = { ...run.samples, [key]: change(run.samples[key], edit) };
  // A modified trace can no longer attest to the original trigger crossing.
  const { trigger, ...rest } = run;
  return trigger?.channel === key ? { ...rest, samples } : { ...run, samples };
}
