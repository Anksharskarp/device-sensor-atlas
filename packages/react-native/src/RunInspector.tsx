import { useMemo, useState, type ComponentType } from "react";
import { Pressable, Text, View } from "react-native";
import { measureInterval, measurePeriod, nearestSample } from "@anksharskarp/sensor-atlas-core";
import type { Channel, Reading, Run } from "@anksharskarp/sensor-atlas-core";
import { Button } from "./Button.js";
import { TracePlot } from "./TracePlot.js";
import { layout } from "./theme.js";
import { instrumentColors as c } from "./tokens.js";

export function TimeCursor({ label, reading, unit, selected, onSelect }: {
  label: string; reading: Reading; unit: string; selected: boolean; onSelect: () => void;
}) {
  return <Button label={label + "  " + reading.t.toFixed(3) + " s  ·  " + reading.value.toFixed(3) + " " + unit}
    accessibilityLabel={"Cursor " + label + ", " + reading.t + " seconds, " + reading.value + " " + unit}
    selected={selected} onPress={onSelect} />;
}

export interface SelectionProps {
  channelKey: string;
  channel: Channel;
  /** Acquired samples between the cursors, in source order and within one segment. */
  readings: readonly Reading[];
  a: Reading;
  b: Reading;
}

export type SelectionAnalysis = "period" | ComponentType<SelectionProps>;

export function PeriodReport({ readings, a }: SelectionProps) {
  const oscillation = useMemo(() => measurePeriod(readings, { segment: a.segment }), [readings, a.segment]);
  return (
    <View style={layout.stack}>
      <Text accessibilityRole="header" style={layout.label}>Period between cursors</Text>
      {oscillation ? <>
        <Text style={layout.result}>{oscillation.periodSeconds.toFixed(3)} s</Text>
        <Text style={layout.label}>{oscillation.cycles} complete cycles · {oscillation.frequencyHz.toFixed(3)} Hz</Text>
        <Text style={layout.label}>Shortest {oscillation.shortestSeconds.toFixed(3)} s · Longest {oscillation.longestSeconds.toFixed(3)} s</Text>
      </> : <Text style={layout.label}>Select at least three rising crossings on an oscillating axis.</Text>}
    </View>
  );
}

interface InspectionProps {
  channelKey: string;
  channel: Channel;
  analysis?: SelectionAnalysis;
}

function CursorSelection({ trace, channelKey, channel, analysis }: InspectionProps & { trace: readonly Reading[] }) {
  const { unit } = channel;
  const first = trace[0];
  const end = trace.length - 1;
  const [aIndex, setA] = useState(0);
  const [bIndex, setB] = useState(Infinity);
  const a = trace[Math.min(aIndex, trace.length - 1)];
  const b = trace[Math.min(bIndex, trace.length - 1)];
  const [active, select] = useState<"A" | "B">("A");
  const current = Math.min(active === "A" ? aIndex : bIndex, end);
  const [table, showTable] = useState(false);
  const [window, setWindow] = useState<{ trace: readonly Reading[]; low: number; high: number }>();
  const zoom = window?.trace === trace;
  const low = zoom ? window.low : 0;
  const high = zoom ? window.high : end;
  const start = trace[low].t;
  const finish = trace[high].t;
  const padding = Math.max(1, Math.abs(start) * Number.EPSILON);
  const plotStart = start === finish && start > 0 ? start - padding : start;
  const plotEnd = start === finish && start <= 0 ? finish + padding : finish;
  const pageSize = 6;
  const offset = low + Math.floor((current - low) / pageSize) * pageSize;
  const left = Math.min(aIndex, bIndex, end);
  const right = Math.min(Math.max(aIndex, bIndex), end);
  const move = active === "A" ? setA : setB;
  const stats = useMemo(() => measureInterval(trace, first.segment, a.t, b.t)!, [trace, first.segment, a, b]);
  const Report = analysis === "period" ? PeriodReport : analysis;
  const selected = useMemo(() => Report ? trace.slice(left, right + 1) : [], [Report, trace, left, right]);
  function step(direction: number) {
    move(Math.max(low, Math.min(high, current + direction)));
  }
  return (
    <View style={layout.stack}>
      <View style={layout.row}>
        <Button label={table ? "Graph" : "Data table"} onPress={() => showTable(!table)} />
        <Button label={zoom ? "Full plot" : "Zoom to A–B"} disabled={!zoom && (left === right || left === low && right === high)}
          onPress={() => setWindow(zoom ? undefined : { trace, low: left, high: right })} />
      </View>
      {table ? <>
        <View style={layout.axis}>
          <Text style={layout.caption}>Time (s)</Text>
          <Text style={layout.caption}>Value ({unit})</Text>
        </View>
        {trace.slice(offset, Math.min(offset + pageSize, high + 1)).map(({ t, value }, i) =>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: current === offset + i }} key={t}
            onPress={() => move(offset + i)} style={[layout.axis, { alignItems: "center", minHeight: 44, padding: 6,
              backgroundColor: current === offset + i ? c.inset : c.paper }]}>
            <Text style={[layout.caption, { flex: 1 }]}>{t}</Text>
            <Text style={[layout.caption, { flex: 1, textAlign: "right" }]}>{value}</Text>
          </Pressable>)}
        <View style={layout.row}>
          <Button label="Earlier" disabled={offset === low} onPress={() => step(-pageSize)} />
          <Button label="Later" disabled={offset + pageSize > high} onPress={() => step(pageSize)} />
          <Text style={layout.caption}>{offset + 1}–{Math.min(offset + pageSize, high + 1)} of {trace.length}</Text>
        </View>
      </> : <TracePlot readings={trace} segment={first.segment} start={plotStart} end={plotEnd}
        unit={unit} cursors={[a.t, b.t]} onCursor={t => move(trace.indexOf(nearestSample(trace, first.segment, t)!))} />}
      <Text style={layout.label}>Select a cursor, then {table ? "tap a reading." : "drag it on the plot."}</Text>
      <View style={layout.row}>
        <TimeCursor label="A" reading={a} unit={unit} selected={active === "A"} onSelect={() => select("A")} />
        <TimeCursor label="B" reading={b} unit={unit} selected={active === "B"} onSelect={() => select("B")} />
      </View>
      <View style={layout.row}>
        <Button label="Previous sample" disabled={current === low} onPress={() => step(-1)} />
        <Button label="Next sample" disabled={current === high} onPress={() => step(1)} />
      </View>
      {Report && <Report channelKey={channelKey} channel={channel} readings={selected} a={a} b={b} />}
      <Text style={layout.label}>B − A  {(b.t - a.t).toFixed(3)} s  ·  {stats.deltaValue.toFixed(3)} {unit}</Text>
      <Text style={layout.label}>{stats.count} samples over {stats.coveredSeconds.toFixed(3)} s</Text>
      <Text style={layout.label}>Min {stats.min.toFixed(3)}  ·  Max {stats.max.toFixed(3)}  ·  Sample mean {stats.sampleMean.toFixed(3)} {unit}</Text>
    </View>
  );
}

export function SampleInspector({ readings, ...inspection }: InspectionProps & { readings: readonly Reading[] }) {
  const segments = useMemo(() => Array.from(new Set(readings.map(s => s.segment))), [readings]);
  const [chosen, choose] = useState<number>();
  const segment = chosen !== undefined && segments.includes(chosen) ? chosen : segments[segments.length - 1];
  const trace = useMemo(() => readings.filter(s => s.segment === segment), [readings, segment]);
  if (!trace.length) return <Text style={layout.label}>No samples in this channel.</Text>;
  return (
    <View style={layout.stack}>
      {segments.length > 1 && <View style={layout.row}>{segments.map(s =>
        <Button key={s} label={"Segment " + s} selected={s === segment} onPress={() => choose(s)} />)}</View>}
      <CursorSelection key={segment} trace={trace} {...inspection} />
    </View>
  );
}

export function RunInspector<K extends string>({ run, analysis }: { run: Run<K>; analysis?: SelectionAnalysis }) {
  const keys = Object.keys(run.channels) as K[];
  const [chosen, choose] = useState(keys[0]);
  const key = keys.includes(chosen) ? chosen : keys[0];
  return (
    <View style={layout.panel}>
      <Text accessibilityRole="header" style={layout.heading}>{run.name}</Text>
      {keys.length > 1 && <View style={layout.row}>{keys.map(k =>
        <Button key={k} label={k} selected={k === key} onPress={() => choose(k)} />)}</View>}
      <Text style={layout.label}>{key} · {run.channels[key].unit}</Text>
      {run.trigger?.channel === key && <Text style={layout.label}>Triggered at {run.trigger.t.toFixed(3)} s · {run.trigger.edge} through {run.trigger.level} {run.channels[key].unit} · Segment {run.trigger.segment}</Text>}
      <SampleInspector key={key} analysis={analysis} readings={run.samples[key]} channelKey={key} channel={run.channels[key]} />
    </View>
  );
}
