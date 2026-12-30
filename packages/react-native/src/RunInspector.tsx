import { useMemo, useState, type ComponentType } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { measureInterval, measurePeriod, nearestSample } from "@anksharskarp/sensor-atlas-core";
import type { Channel, Reading, Run } from "@anksharskarp/sensor-atlas-core";
import { ChannelPicker } from "./ChannelPicker.js";
import { Button } from "./Button.js";
import { SampleScale } from "./SampleScale.js";
import { TracePlot } from "./TracePlot.js";
import { layout } from "./theme.js";
import { instrumentColors as c } from "./tokens.js";

function cursorText(label: string, reading: Reading, unit: string) {
  const value = Number(reading.value.toPrecision(6));
  return {
    value,
    accessibilityLabel: "Cursor " + label + ", " + reading.t + " seconds, " + value + " " + unit,
  };
}

export function TimeCursor({ label, reading, unit, selected, onSelect }: {
  label: string; reading: Reading; unit: string; selected: boolean; onSelect: () => void;
}) {
  const { value, accessibilityLabel } = cursorText(label, reading, unit);
  const color = label === "B" ? c.blue : c.onField;
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel}
    accessibilityState={{ selected }} onPress={onSelect}
    style={({ pressed }) => [styles.cursor, selected && styles.active, pressed && styles.pressed]}>
    <View style={layout.row}>
      <Svg width={3} height={14} accessible={false}>
        <Path d="M1.5 0v14" stroke={color} strokeWidth={2} strokeDasharray={label === "B" ? "3 2" : undefined} />
      </Svg>
      <Text style={[styles.letter, { color }]}>{label}</Text>
      <Text style={[layout.scaleLabel, selected && { color: c.onField }]}>{reading.t} s</Text>
    </View>
    <Text style={[styles.reading, { color }]}>{value} <Text style={styles.unit}>{unit}</Text></Text>
  </Pressable>;
}

function Step({ forward, disabled, onPress }: { forward?: boolean; disabled: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={forward ? "Next sample" : "Previous sample"}
    accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.step, pressed && styles.pressed, disabled && layout.disabled]}>
    <Svg width={21} height={21} viewBox="0 0 24 24" accessible={false}>
      <Path fill={c.onField} d={forward ? "M18 5h2v14h-2zM5 5l11 7-11 7z" : "M4 5h2v14H4zM19 5 8 12l11 7z"} />
    </Svg>
  </Pressable>;
}

const styles = StyleSheet.create({
  instrument: { backgroundColor: c.field, borderRadius: 14, paddingVertical: 6 },
  cursors: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 6, gap: 4 },
  cursor: { backgroundColor: c.field, paddingVertical: 9, paddingHorizontal: 9, gap: 3, borderRadius: 9 },
  active: { backgroundColor: c.grid },
  letter: { fontSize: 14, fontWeight: "700" },
  reading: { fontSize: 16, fontWeight: "500", fontVariant: ["tabular-nums"], letterSpacing: -0.35 },
  unit: { fontSize: 13, fontWeight: "400" },
  steps: { backgroundColor: c.graphite, flexDirection: "row", alignItems: "center", borderRadius: 9, marginHorizontal: 6 },
  step: { width: 52, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 9 },
  pressed: { backgroundColor: c.secondary },
});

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
  initialReading?: Reading;
}

function CursorSelection({ trace, channelKey, channel, analysis, initialReading }: InspectionProps & { trace: readonly Reading[] }) {
  const { fontScale } = useWindowDimensions();
  const { unit } = channel;
  const first = trace[0];
  const end = trace.length - 1;
  const [aIndex, setA] = useState(() => initialReading ? Math.max(0, trace.indexOf(initialReading)) : 0);
  const [bIndex, setB] = useState(Infinity);
  const a = trace[Math.min(aIndex, trace.length - 1)];
  const b = trace[Math.min(bIndex, trace.length - 1)];
  const [active, select] = useState<"A" | "B">("A");
  const current = Math.min(active === "A" ? aIndex : bIndex, end);
  const [table, showTable] = useState(false);
  const [window, setWindow] = useState<{ low: number; high: number }>();
  const low = window?.low ?? 0;
  const high = window?.high ?? end;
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
    const next = Math.max(low, Math.min(high, current + direction));
    move(next);
    AccessibilityInfo.announceForAccessibility(cursorText(active, trace[next], unit).accessibilityLabel);
  }
  const cursors = <View style={styles.cursors}>
    {(["A", "B"] as const).map(label => <View key={label} style={{ flexBasis: 146 * fontScale, flexGrow: 1, flexShrink: 1 }}>
      <TimeCursor label={label} reading={label === "A" ? a : b} unit={unit}
        selected={active === label} onSelect={() => select(label)} />
    </View>)}
  </View>;
  const steps = <View style={styles.steps}>
    <Step disabled={current === low} onPress={() => step(-1)} />
    <SampleScale index={current} count={trace.length} low={low} high={high} onChange={move}
      reading={cursorText(active, trace[current], unit).accessibilityLabel} />
    <Step forward disabled={current === high} onPress={() => step(1)} />
  </View>;
  return (
    <View style={layout.stack}>
      <View style={layout.row}>
        <Button label={table ? "Graph" : "Data table"} onPress={() => showTable(!table)} />
        <Button label={window ? "Full plot" : "Zoom to A–B"} disabled={!window && (left === right || left === low && right === high)}
          onPress={() => setWindow(window ? undefined : { low: left, high: right })} />
        <Button label="Reset" disabled={a === first && b === trace[end]} accessibilityLabel="Reset cursors and zoom"
          onPress={() => { setA(0); setB(Infinity); select("A"); setWindow(undefined); }} />
      </View>
      {table ? <>
        {cursors}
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
        {steps}
      </> : <View style={styles.instrument}>
        {cursors}
        <TracePlot readings={trace} segment={first.segment} start={plotStart} end={plotEnd}
          unit={unit} selection={{ a, b, active }} onCursor={t => move(trace.indexOf(nearestSample(trace, first.segment, t)!))} />
        {steps}
      </View>}
      {Report && <Report channelKey={channelKey} channel={channel} readings={selected} a={a} b={b} />}
      <Text style={layout.label}>B − A  {(b.t - a.t).toFixed(3)} s  ·  {stats.deltaValue.toFixed(3)} {unit}</Text>
      <Text style={layout.label}>{stats.count} samples over {stats.coveredSeconds.toFixed(3)} s</Text>
      <Text style={layout.label}>Min {stats.min.toFixed(3)}  ·  Max {stats.max.toFixed(3)}  ·  Sample mean {stats.sampleMean.toFixed(3)} {unit}</Text>
    </View>
  );
}

export function SampleInspector({ readings, initialReading, ...inspection }: InspectionProps & { readings: readonly Reading[] }) {
  const segments = useMemo(() => Array.from(new Set(readings.map(s => s.segment))), [readings]);
  // Object identity keeps a timestamp from another source or a restarted clock out of the selection.
  const anchor = useMemo(() => initialReading && readings.includes(initialReading) ? initialReading : undefined,
    [readings, initialReading]);
  const start = anchor?.segment ?? segments[segments.length - 1];
  const [selection, choose] = useState({ readings, segment: start, revision: 0 });
  // A replacement recording can reuse both the channel and segment number.
  if (selection.readings !== readings) choose({ readings, segment: start, revision: selection.revision + 1 });
  const { segment } = selection;
  const trace = useMemo(() => readings.filter(s => s.segment === segment), [readings, segment]);
  if (!trace.length) return <Text style={layout.label}>No samples in this channel.</Text>;
  return (
    <View style={layout.stack}>
      {segments.length > 1 && <View style={layout.row}>{segments.map(s =>
        <Button key={s} label={"Segment " + s} selected={s === segment} onPress={() => choose({ ...selection, segment: s })} />)}</View>}
      <CursorSelection key={selection.revision + ":" + segment} trace={trace} initialReading={anchor} {...inspection} />
    </View>
  );
}

export function RunInspector<K extends string>({ run, analysis, initialChannel, initialReading }: {
  run: Run<K>; analysis?: SelectionAnalysis; initialChannel?: K;
  /** Place cursor A at a reading from the opening channel's samples array. */
  initialReading?: Reading;
}) {
  const keys = Object.keys(run.channels) as K[];
  const [chosen, choose] = useState<{ run: Run<K>; key: K }>();
  const preferred = initialChannel ?? run.trigger?.channel;
  const first = preferred && run.samples[preferred]?.length ? preferred : keys.find(k => run.samples[k].length) ?? keys[0];
  const key = chosen?.run === run ? chosen.key : first;
  return (
    <View style={layout.panel}>
      <Text accessibilityRole="header" style={layout.heading}>{run.name}</Text>
      <ChannelPicker channels={keys} selected={key} label={key + " · " + run.channels[key].unit}
        onSelect={k => choose({ run, key: k })} />
      {run.trigger?.channel === key && <Text style={layout.label}>Triggered at {run.trigger.t.toFixed(3)} s · {run.trigger.edge} through {run.trigger.level} {run.channels[key].unit} · Segment {run.trigger.segment}</Text>}
      <SampleInspector key={key} analysis={analysis} readings={run.samples[key]} channelKey={key} channel={run.channels[key]}
        initialReading={key === first ? initialReading : undefined} />
    </View>
  );
}
