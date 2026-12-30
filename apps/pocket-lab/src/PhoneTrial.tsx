import { memo, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Pressable, StyleSheet, Text, View } from "react-native";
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

const x = (fraction: number) => 149 + 164 * fraction;

function traces(run: Run) {
  return signals.map(({ key }, row) => {
    const values = run.samples[key].map(s => s.value);
    const min = Math.min(...values), max = Math.max(...values);
    const y = values.map(v => 50 + 52 * row - 42 * (v - min) / (max - min));
    const points = y.map((v, i) => [x(i / (values.length - 1)), v].join(",")).join(" ");
    return { key, y, points };
  });
}

const Waves = memo(function Waves({ waves, selected }: { waves: ReturnType<typeof traces>; selected: number }) {
  return <G>
    {[0, .25, .5, .75, 1].map(i => <Line key={i} x1={x(i)} x2={x(i)} y1={6} y2={156} stroke={c.divider} />)}
    {waves.map(({ key, points }, i) => <G key={key}>
      <Line x1={x(0)} x2={x(1)} y1={29 + i * 52} y2={29 + i * 52} stroke={c.grid} />
      <Polyline points={points} stroke={colors[i]} fill="none" strokeWidth={selected === i ? 2 : 1.25}
        opacity={selected === i ? 1 : .55} />
    </G>)}
  </G>;
});

export function PhoneTrial({ onNavigate }: { onNavigate: () => void }) {
  const run = useMemo(motionRun, []);
  const waves = useMemo(() => traces(run), [run]);
  const position = useRef(0);
  const [selected, select] = useState(0);
  const [inspecting, inspect] = useState(false);
  const signal = signals[selected];
  const timeline = run.samples[signal.key];
  const { index, controls, seek } = usePlayback(timeline, position, i =>
    signal.label + " " + timeline[i].value.toFixed(signal.digits) + " " + signal.unit);
  const time = timeline[index].t;
  const turn = nextTurn(index);
  const turnLabel = turn <= index ? "First turning point" : index < turns[0] ? "Jump to turning point" : "Next turning point";
  const cursor = x(index / (timeline.length - 1));
  const { angle } = pose(time);

  useEffect(() => {
    onNavigate();
    if (!inspecting) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      inspect(false);
      return true;
    });
    return () => back.remove();
  }, [inspecting, onNavigate]);

  return <View style={{ gap: 14 }}>
    {inspecting ? <>
      <ActionButton label="Back to playback" onPress={() => inspect(false)} />
      <RunInspector run={run} initialChannel={signal.key} initialReading={timeline[index]} analysis={SelectionReport} />
    </> : <>
      <View style={styles.stage}>
        <View style={styles.row}>
          <Text style={styles.heading}>Simulation · {sampleRate} Hz</Text>
          <Text style={styles.reading}>{time.toFixed(2)} s</Text>
        </View>
        <Svg width="100%" height={176} viewBox="0 0 320 166" accessible={false}>
          <Phone angle={angle} />
          <Waves waves={waves} selected={selected} />
          <Line x1={cursor} x2={cursor} y1={6} y2={156} stroke={c.light} />
          <Circle cx={cursor} cy={waves[selected].y[index]} r={5} fill={colors[selected]} stroke={c.panel} strokeWidth={2} />
        </Svg>
        <View>
          {signals.map(({ key, unit, label, digits }, i) => {
            const active = selected === i;
            return <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: active }}
              onPress={() => { seek(index, false); select(i); }}
              style={({ pressed }) => [styles.row, styles.signal, pressed && styles.pressed]}>
              <View style={styles.name}>
                <View style={[styles.dot, { backgroundColor: active ? colors[i] : c.grid }]} />
                <Text style={[styles.label, active && { color: c.light }]}>{label} · {key.split(".")[1].toUpperCase()}</Text>
              </View>
              <Text style={[styles.reading, { color: active ? colors[i] : c.dim }]}>{run.samples[key][index].value.toFixed(digits)} {unit}</Text>
            </Pressable>;
          })}
        </View>
        {controls}
        <Pressable accessibilityRole="button" onPress={() => seek(turn)}
          style={({ pressed }) => [styles.row, styles.signal, pressed && styles.pressed]}>
          <Text style={[styles.label, { color: c.light }]}>{turnLabel}</Text>
          <Text style={styles.label}>{timeline[turn].t.toFixed(2)} s</Text>
        </Pressable>
      </View>
      <Text style={styles.hint}>Select a sensor. Step forward or back one sample to see what changes at a turn.</Text>
      <ActionButton label="Inspect sample" onPress={() => { seek(index, false); inspect(true); }} />
    </>}
    <SaveRun run={run} editName={false} />
  </View>;
}

const styles = StyleSheet.create({
  stage: { backgroundColor: c.panel, borderRadius: 14, padding: 16, paddingBottom: 6, gap: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 6 },
  signal: { minHeight: 44, paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.grid },
  name: { flexDirection: "row", alignItems: "center", gap: 9, maxWidth: "100%" },
  dot: { width: 7, height: 7, borderRadius: 4 },
  pressed: { opacity: .65 },
  heading: { color: c.light, fontSize: 18, fontWeight: "500", letterSpacing: -0.5 },
  reading: { color: c.light, fontVariant: ["tabular-nums"], fontSize: 17, fontWeight: "600" },
  label: { flexShrink: 1, color: c.dim, fontSize: 16 },
  hint: { color: c.secondary, fontSize: 16, lineHeight: 23 },
});
