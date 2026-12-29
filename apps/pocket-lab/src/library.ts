import type { File } from "expo-file-system";
import { traceEnvelope, type Run } from "@anksharskarp/sensor-atlas-core";

// Store only the first uninterrupted trace's shape in the library index.
function preview(run: Run) {
  const trace = Object.values(run.samples).find(samples => samples.length);
  if (!trace) return;
  const { segment, t: start } = trace[0];
  const next = trace.findIndex(s => s.segment !== segment);
  const end = trace[(next < 0 ? trace.length : next) - 1].t;
  if (start === end) return;
  const points = traceEnvelope(trace, segment, start, end, 36);
  const values = points.map(s => s.value);
  const min = Math.min(...values), max = Math.max(...values);
  return points.map(({ t, value }) => {
    const x = Math.round((t - start) / (end - start) * 80);
    const y = max === min ? 16 : 2 + Math.round((max - value) / (max - min) * 28);
    return x + "," + y;
  }).join(" ");
}

export function describeRun(file: File, run?: Run) {
  const name = run ? run.name.trim() || "Untitled run" : file.name;
  const savedAt = file.lastModified;
  const channels = run ? Object.entries(run.channels) : [];
  const search = [name, ...channels.flatMap(([key, channel]) => [key, channel.quantity, channel.unit])];
  const samples = run ? Object.values(run.samples).reduce((total, readings) => total + readings.length, 0) : null;
  const units = [...new Set(channels.map(([, channel]) => channel.unit))].join(", ");
  return { file, name, savedAt, units, samples, preview: run && preview(run), search: search.join(" ").toLowerCase() };
}

export type RunEntry = ReturnType<typeof describeRun>;

export function findRuns(entries: RunEntry[], query: string, sort: "Newest" | "Name") {
  const text = query.trim().toLowerCase();
  const results = entries.filter(entry => entry.search.includes(text));
  return results.sort((a, b) => {
    const byName = sort === "Name" ? a.name.localeCompare(b.name) : 0;
    return byName || (b.savedAt ?? 0) - (a.savedAt ?? 0) || b.file.name.localeCompare(a.file.name);
  });
}
