import { useEffect, useMemo, useState } from "react";
import { BackHandler, StyleSheet, Text, View } from "react-native";
import {
  alignTraces, measureInterval, measurePeriod, nearestSample, type Reading, type Run, type TraceSelection,
} from "@anksharskarp/sensor-atlas-core";
import { Button } from "./Button.js";
import { TracePlot } from "./TracePlot.js";
import { layout } from "./theme.js";
import { instrumentColors as c } from "./tokens.js";

interface Side {
  label: "A" | "B";
  selection: TraceSelection;
}

function channels(run: Run) {
  return Object.keys(run.channels).filter(key => run.samples[key].length);
}

function initial(run: Run, preferred?: string): TraceSelection | undefined {
  const keys = channels(run);
  if (!keys.length) return;
  const channel = preferred && keys.includes(preferred) ? preferred : keys[0];
  return { run, channel, segment: run.samples[channel][0].segment };
}

function extent(first: number, last: number) {
  if (first !== last) return { start: first, end: last };
  const pad = Math.max(0.5, Math.abs(first) * Number.EPSILON);
  return first > 0 ? { start: first - pad, end: last } : { start: first, end: last + pad };
}

function MarkerPicker({ label, selection, save, cancel }: Side & {
  save: (next: TraceSelection) => void;
  cancel: () => void;
}) {
  const [chosen, change] = useState(selection);
  const draft = chosen.run === selection.run ? chosen : selection;
  useEffect(() => {
    const handler = BackHandler.addEventListener("hardwareBackPress", () => { cancel(); return true; });
    return () => handler.remove();
  }, [cancel]);
  const { run, channel, segment, origin } = draft;
  const { unit, quantity, clock, timestampKind } = run.channels[channel];
  const samples = run.samples[channel];
  const segments = useMemo(() => [...new Set(samples.map(s => s.segment))], [samples]);
  const trace = useMemo(() => samples.filter(s => s.segment === segment), [samples, segment]);
  const index = origin === undefined ? 0 : trace.findIndex(s => s.t === origin);
  const point = trace[index];
  const value = Number(point.value.toPrecision(7));
  const trigger = run.trigger;
  const keys = channels(run);
  function mark(t: number) {
    change({ ...draft, origin: t });
  }
  return <View style={layout.panel}>
    <Text style={layout.heading} accessibilityRole="header">{label} · {run.name}</Text>
    {keys.length > 1 && <View style={layout.row}>{keys.map(key =>
      <Button key={key} label={key} selected={key === channel} onPress={() => {
        if (key !== channel) change(initial(run, key)!);
      }} />)}</View>}
    {segments.length > 1 && <View style={layout.row}>{segments.map(id =>
      <Button key={id} label={"Segment " + id} selected={id === segment}
        onPress={() => { if (id !== segment) change({ run, channel, segment: id }); }} />)}</View>}
    <Text style={layout.caption}>{channel === quantity ? channel : channel + " · " + quantity} · {clock} · {timestampKind ?? "source"} time</Text>
    <TracePlot readings={trace} segment={segment} unit={unit} {...extent(trace[0].t, trace[trace.length - 1].t)}
      cursors={[point.t]} onCursor={t => mark(nearestSample(trace, segment, t)!.t)} />
    <Text style={layout.label} accessibilityLiveRegion="polite" accessibilityLabel={point.t + " seconds, " + value + " " + unit}>
      {point.t} s · {value} {unit}
    </Text>
    <View style={layout.row}>
      <Button label="Previous sample" disabled={index === 0} onPress={() => mark(trace[index - 1].t)} />
      <Button label="Next sample" disabled={index === trace.length - 1} onPress={() => mark(trace[index + 1].t)} />
      <Button label="Start" disabled={!index} onPress={() => mark(trace[0].t)} />
      {trigger?.channel === channel && trigger.segment === segment && trace.some(s => s.t === trigger.t) &&
        <Button label="Trigger" onPress={() => mark(trigger.t)} />}
    </View>
    <View style={layout.row}>
      <Button primary label={"Set marker " + label} onPress={() => save(draft)} />
      <Button label="Cancel" onPress={cancel} />
    </View>
  </View>;
}

function summary(readings: readonly Reading[], segment: number) {
  const stats = measureInterval(readings, segment, readings[0].t, readings[readings.length - 1].t)!;
  return { ...stats, period: measurePeriod(readings, { segment }) };
}

function Results({ reference, trial }: { reference: TraceSelection; trial: TraceSelection }) {
  const [mean, setMean] = useState(false);
  const result = useMemo(() => {
    try {
      const pair = alignTraces(reference, trial);
      const a = summary(pair.reference, reference.segment);
      const b = summary(trial.run.samples[trial.channel].filter(s => s.segment === trial.segment), trial.segment);
      return { pair, a, b };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }, [reference, trial]);
  if (!result.pair) return <Text accessibilityRole="alert" style={layout.label}>{result.error}</Text>;
  const { pair, a, b } = result;
  const unit = reference.run.channels[reference.channel].unit;
  const start = Math.min(pair.reference[0].t, pair.trial[0].t);
  const end = Math.max(pair.reference[pair.reference.length - 1].t, pair.trial[pair.trial.length - 1].t);
  const periods = a.period && b.period;
  const timing = periods && !mean;
  const delta = timing ? b.period!.periodSeconds - a.period!.periodSeconds : b.sampleMean - a.sampleMean;
  const value = (stats: typeof a) => timing
    ? stats.period!.periodSeconds.toFixed(3) + " s · " + stats.period!.cycles + " cycles"
    : Number(stats.sampleMean.toPrecision(6)) + " " + unit + " · " + stats.count + " samples";
  return <>
    <TracePlot readings={pair.reference} segment={reference.segment} overlay={{ readings: pair.trial, segment: trial.segment }}
      unit={unit} {...extent(start, end)} cursors={[pair.referenceTime]} />
    <View style={layout.stack}>
      <Text style={layout.label}>{timing ? "Period" : "Sample mean"} · B − A</Text>
      <Text style={layout.result}>{delta > 0 ? "+" : ""}{timing ? delta.toFixed(3) + " s" : Number(delta.toPrecision(6)) + " " + unit}</Text>
      <Text style={layout.caption}>A   {value(a)}</Text>
      <Text style={layout.caption}>B   {value(b)}</Text>
      {periods && <Button label={mean ? "Compare periods" : "Compare sample means"} onPress={() => setMean(!mean)} />}
      <Text style={layout.caption}>Both full segments · time axis from A</Text>
    </View>
  </>;
}

function Legend({ label, selection: { run, channel, segment, origin }, edit }: Side & { edit: () => void }) {
  const info = run.channels[channel];
  const trace = run.samples[channel];
  const t = origin ?? trace.find(s => s.segment === segment)!.t;
  const segmented = trace[0].segment !== trace[trace.length - 1].segment;
  return <View style={styles.legend}>
    <View style={styles.description}>
      <Text style={styles.name}>{label} · {run.name}</Text>
      <Text style={layout.caption}>{channel} ({info.unit}){segmented ? " · Segment " + segment : ""} · {t} s</Text>
    </View>
    <Button label={"Align " + label} onPress={edit} />
  </View>;
}

/** Compare two recordings locally. Moving an alignment marker leaves both recordings intact. */
export function RunComparison({ reference, trial }: { reference: Run; trial: Run }) {
  const [chosenA, setA] = useState<TraceSelection>();
  const [chosenB, setB] = useState<TraceSelection>();
  const [edit, setEdit] = useState<"A" | "B">();
  const a = useMemo(() => chosenA?.run === reference ? chosenA : initial(reference), [chosenA, reference]);
  const b = useMemo(() => chosenB?.run === trial ? chosenB : initial(trial, initial(reference)?.channel), [chosenB, trial, reference]);
  if (!a || !b) return <Text style={layout.label}>Choose two recordings with samples.</Text>;
  if (edit) return <MarkerPicker key={edit} label={edit} selection={edit === "A" ? a : b}
    save={next => { (edit === "A" ? setA : setB)(next); setEdit(undefined); }} cancel={() => setEdit(undefined)} />;
  return <View style={layout.panel}>
    <Legend label="A" selection={a} edit={() => setEdit("A")} />
    <Legend label="B" selection={b} edit={() => setEdit("B")} />
    <Results reference={a} trial={b} />
  </View>;
}

const styles = StyleSheet.create({
  legend: { flexDirection: "row", alignItems: "center", gap: 10 },
  description: { flex: 1, gap: 3 },
  name: { color: c.ink, fontSize: 15, fontWeight: "600", letterSpacing: -0.35 },
});
