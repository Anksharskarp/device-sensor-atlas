import type { File } from "expo-file-system";
import type { Run } from "@anksharskarp/sensor-atlas-core";

export function describeRun(file: File, run?: Run) {
  const name = run ? run.name.trim() || "Untitled run" : file.name;
  const savedAt = file.lastModified;
  const channels = run ? Object.entries(run.channels) : [];
  const search = [name, ...channels.flatMap(([key, channel]) => [key, channel.quantity, channel.unit])];
  const samples = run ? Object.values(run.samples).reduce((total, readings) => total + readings.length, 0) : null;
  const units = [...new Set(channels.map(([, channel]) => channel.unit))].join(", ");
  return { file, name, savedAt, units, samples, search: search.join(" ").toLowerCase() };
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
