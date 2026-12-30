import { memo, useMemo, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G, Line, Path, Polyline, Rect } from "react-native-svg";
import type { Run } from "@anksharskarp/sensor-atlas-core";
import { ActionButton, instrumentColors as c, RunInspector } from "@anksharskarp/sensor-atlas-react-native";
import { nextTurn, pose, sampleRate, signals, turns } from "./instruments/motion";
import { motionRun } from "./motionRun";
import { SaveRun } from "./SavedRuns";
import { SelectionReport } from "./SelectionReport";
import { usePlayback } from "./Transport";

const colors = [c.amber, c.blue, c.light];

function Phone({ angle }: { angle: number }) {
  // Project the two faces of a phone rolling about its long axis onto the same fixed view.
  const yaw = .56, pitch = .91;
  const x = Math.cos(yaw) * Math.cos(angle);
  const y = Math.sin(yaw) * Math.sin(pitch) * Math.cos(angle) + Math.cos(pitch) * Math.sin(angle);
  const dx = -Math.sin(yaw), dy = Math.cos(yaw) * Math.sin(pitch);
  const transform = (depth: number) => {
    const u = -Math.cos(yaw) * Math.sin(angle);
    const v = Math.cos(pitch) * Math.cos(angle) - Math.sin(yaw) * Math.sin(pitch) * Math.sin(angle);
    return "matrix(" + [x, y, dx, dy, depth * u, depth * v].join(" ") + ")";
  };
  return <G transform="translate(68 81)">
    <Line x1={-dx * 106} y1={-dy * 106} x2={dx * 106} y2={dy * 106} stroke={c.scale} strokeDasharray="3 4" />
    {[6, 3, 0].map(d => <Rect key={d} transform={transform(d)} x={-36} y={-73} width={72} height={146}
      rx={10} stroke={d ? c.secondary : c.light} strokeWidth={1.5} fill={c.panel} />)}
    <G transform={transform(0)}>
      <Rect x={-32} y={-69} width={64} height={138} rx={7} stroke={c.grid} fill={c.field} />
      <Rect x={-10} y={-65} width={20} height={4} rx={2} fill={c.dim} />
      <Path d="M-31 0h62M0 -50V50" stroke={c.grid} />
      <Circle r={19} stroke={c.blue} fill="none" />
      <Path d="M0 41V-41m-4 6 4-6 4 6" stroke={c.amber} strokeWidth={1.5} fill="none" />
      <Circle r={3} fill={c.amber} />
    </G>
  </G>;
}

const Waves = memo(function Waves({ run }: { run: Run }) {
  return <G>
    {[0, 1, 2, 3, 4].map(i => <Line key={i} x1={149 + i * 42} x2={149 + i * 42} y1={6} y2={156} stroke={c.divider} />)}
    {signals.map(({ key }, row) => {
      const samples = run.samples[key];
      const values = samples.map(s => s.value);
      const min = Math.min(...values), max = Math.max(...values);
      const points = values.map((v, i) => [149 + 168 * i / (values.length - 1), 50 + 52 * row - 42 * (v - min) / (max - min)].join(","));
      return <G key={key}>
        <Line x1={149} x2={317} y1={29 + row * 52} y2={29 + row * 52} stroke={c.grid} />
        <Polyline points={points.join(" ")} stroke={colors[row]} fill="none" strokeWidth={1.65} />
      </G>;
    })}
  </G>;
});

export function PhoneTrial() {
  const run = useMemo(motionRun, []);
  const position = useRef(0);
  const timeline = run.samples[signals[0].key];
  const { index, controls, seek } = usePlayback(timeline, position);
  const time = timeline[index].t;
  const turn = nextTurn(index);
  const cursor = 149 + 168 * index / (timeline.length - 1);
  const { angle } = pose(time);
  return <View style={{ gap: 14 }}>
    <View style={styles.stage}>
      <View style={styles.row}>
        <Text style={styles.heading}>Simulation · {sampleRate} Hz</Text>
        <Text style={styles.reading}>{time.toFixed(2)} s</Text>
      </View>
      <Svg width="100%" height={196} viewBox="0 0 320 166" accessible={false}>
        <Phone angle={angle} />
        <Waves run={run} />
        <Line x1={cursor} x2={cursor} y1={6} y2={156} stroke={c.light} />
      </Svg>
      {signals.map(({ key, unit, label, digits }, i) => <View key={key} style={styles.row}>
        <Text style={styles.label}>{label} · {key.split(".")[1].toUpperCase()}</Text>
        <Text style={[styles.reading, { color: colors[i] }]}>{run.samples[key][index].value.toFixed(digits)} {unit}</Text>
      </View>)}
      {controls}
    </View>
    <Text style={styles.hint}>At each turning point the phone stops rolling for an instant. Step one sample either way to see the gyroscope change sign.</Text>
    <ActionButton label={turn <= index ? "First turning point" : index < turns[0] ? "Jump to turning point" : "Next turning point"}
      onPress={() => seek(turn)} />
    <SaveRun run={run} editName={false} />
    <RunInspector run={run} initialChannel="field.z" analysis={SelectionReport} />
  </View>;
}

const styles = StyleSheet.create({
  stage: { backgroundColor: c.panel, borderRadius: 14, padding: 16, gap: 10 },
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 6 },
  heading: { color: c.light, fontSize: 18, fontWeight: "500", letterSpacing: -0.5 },
  reading: { color: c.light, fontVariant: ["tabular-nums"], fontSize: 17, fontWeight: "600" },
  label: { color: c.dim, fontSize: 16 },
  hint: { color: c.secondary, fontSize: 16, lineHeight: 23 },
});
