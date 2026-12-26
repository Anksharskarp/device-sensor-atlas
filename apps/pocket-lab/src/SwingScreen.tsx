import { memo, useEffect, useMemo, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Ellipse, G, Line, Path, Polyline } from "react-native-svg";
import { createDampedPendulumRun, measurePeriod, pendulumDefaults } from "@anksharskarp/sensor-atlas-core";
import { ActionButton, instrumentColors as c, RunInspector } from "@anksharskarp/sensor-atlas-react-native";
import { SaveRun } from "./SavedRuns";
import { SelectionReport } from "./SelectionReport";

const initial = createDampedPendulumRun();
type Motion = typeof initial.samples;
const rad = Math.PI / 180;

const Scale = memo(function Scale() {
  return <>
    <Line x1={0} x2={0} y1={0} y2={90} stroke={c.grid} strokeDasharray="2 3" />
    <Path d="M-60.1 60.1 A85 85 0 0 0 60.1 60.1" fill="none" stroke={c.grid} />
    {Array.from({ length: 31 }, (_, i) =>
      <Line key={i} x1={0} x2={0} y1={85} y2={i % 5 ? 88 : 92}
        transform={`rotate(${i * 3 - 45})`} stroke={i % 5 ? c.grid : c.dim} />)}
  </>;
});

const Traces = memo(function Traces({ motion }: { motion: Motion }) {
  return <G transform="translate(154 62)">
    {[0, 40, 80, 120, 160].map(x => <Line key={x} x1={x} x2={x} y1={-47} y2={47} stroke={c.divider} />)}
    {[-40, 0, 40].map(y => <Line key={y} x1={0} x2={160} y1={y} y2={y} stroke={y ? c.divider : c.grid} />)}
    {(["rotation", "angle"] as const).map(key => {
      const points = motion[key];
      const scale = Math.max(...points.map(s => Math.abs(s.value)));
      return <Polyline key={key} stroke={key === "angle" ? c.amber : c.blue} strokeWidth={1.55} fill="none"
        points={points.map(s => [s.t * 160 / points[points.length - 1].t, -s.value * 44 / scale].join(",")).join(" ")} />;
    })}
  </G>;
});

function Diagram({ motion, index, length }: { motion: Motion; index: number; length: number }) {
  const angle = motion.angle[index];
  const radius = 48 + length * 20;
  const x = radius * Math.sin(angle.value * rad);
  const y = radius * Math.cos(angle.value * rad);
  const cursor = 154 + 160 * angle.t / motion.angle[motion.angle.length - 1].t;
  return <Svg width="100%" height={136} viewBox="0 0 320 120" accessible={false}>
    <G transform="translate(68 14)">
      <Scale />
      <Line x1={0} y1={0} x2={x} y2={y} stroke={c.light} strokeWidth={1.5} />
      <Circle r={6} fill={c.panel} stroke={c.dim} strokeWidth={2} />
      <Circle r={2} fill={c.light} />
      <G transform={`translate(${x} ${y})`}>
        <Circle r={11} fill="#9b5717" stroke={c.amber} strokeWidth={0.7} />
        <Circle cx={-1} cy={-2} r={9} fill="#e78e20" />
        <Ellipse cx={-2} cy={-4} rx={7} ry={5} fill={c.amber} />
        <Ellipse cx={-4} cy={-6} rx={3} ry={1.6} fill="#fff4c2" />
        <Path d="M4 -8Q10 -6 9 1" stroke={c.signal} strokeWidth={1.4} fill="none" />
      </G>
    </G>
    <Traces motion={motion} />
    {index > 0 && <Line x1={cursor} x2={cursor} y1={13} y2={110} stroke={c.light} />}
  </Svg>;
}

const period = (motion: Motion) => measurePeriod(motion.angle, { segment: 0 })!.periodSeconds.toFixed(3) + " s";

export function SwingPreview({ open }: { open: () => void }) {
  return <Pressable accessibilityRole="button" onPress={open} style={({ pressed }) => [styles.stage, pressed && { opacity: 0.8 }]}>
    <View style={styles.row}>
      <Text style={styles.title}>{initial.name}</Text>
      <Svg width={23} height={23} viewBox="0 0 24 24"><Path d="M5 19 19 5M6 5h13v13" stroke={c.amber} strokeWidth={1.8} fill="none" /></Svg>
    </View>
    <Diagram motion={initial.samples} index={0} length={pendulumDefaults.length} />
    <View style={styles.row}>
      <Text style={styles.caption}>Simulation · 50 Hz</Text>
      <Text style={styles.number}>{period(initial.samples)} period</Text>
    </View>
  </Pressable>;
}

function Playback({ motion, length }: { motion: Motion; length: number }) {
  const [index, setIndex] = useState(0);
  const [playing, play] = useState(false);
  const measured = useMemo(() => period(motion), [motion]);
  const last = motion.angle.length - 1;
  useEffect(() => {
    if (!playing) return;
    const start = performance.now() - motion.angle[index].t * 1000;
    const rate = last / motion.angle[last].t;
    let frame = requestAnimationFrame(tick);
    function tick(time: number) {
      const next = Math.max(0, Math.min(last, Math.round((time - start) / 1000 * rate)));
      setIndex(next);
      if (next === last) play(false);
      else frame = requestAnimationFrame(tick);
    }
    const subscription = AppState.addEventListener("change", state => { if (state !== "active") play(false); });
    return () => { cancelAnimationFrame(frame); subscription.remove(); };
  }, [playing, motion]);
  return <View style={styles.stage}>
    <View style={styles.row}>
      <Text style={styles.number}>{motion.angle[index].value.toFixed(1)}°</Text>
      <Text style={[styles.number, { color: c.blue }]}>{motion.rotation[index].value.toFixed(2)} rad/s</Text>
      <Text style={styles.caption}>{motion.angle[index].t.toFixed(2)} s</Text>
    </View>
    <Diagram motion={motion} index={index} length={length} />
    <View style={styles.row}>
      <Pressable accessibilityRole="button" style={styles.play} onPress={() => {
        if (index === last) setIndex(0);
        play(!playing);
      }}>
        <Text style={styles.playLabel}>{playing ? "Pause" : index === last ? "Replay" : "Play"}</Text>
      </Pressable>
      <Text style={styles.caption}>Period · {measured}</Text>
    </View>
  </View>;
}

const parameters = [
  ["length", "Length", 0.05, 0.25, 1.2, " m"],
  ["degrees", "Release", 5, 5, 45, "°"],
  ["damping", "Damping", 0.02, 0, 0.5, " s⁻¹"],
] as const;

export function SwingScreen() {
  const [values, change] = useState<{ length: number; degrees: number; damping: number }>(pendulumDefaults);
  const model = useMemo(() => createDampedPendulumRun(values), [values]);
  const name = parameters.map(([key, , , , , unit]) => values[key] + unit).join(" · ");
  const run = useMemo(() => ({ ...model, name: "Pendulum · " + name }), [model, name]);
  return <View style={{ gap: 14 }}>
    <Playback key={name} motion={model.samples} length={values.length} />
    {parameters.map(([key, label, step, min, max, unit]) => {
      const value = values[key];
      function adjust(delta: number) {
        change({ ...values, [key]: Math.max(min, Math.min(max, Number((value + delta).toFixed(2)))) });
      }
      return <View style={styles.row} key={key}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.row}>
          <ActionButton label="−" accessibilityLabel={"Decrease " + label} onPress={() => adjust(-step)} disabled={value <= min} />
          <Text style={styles.value}>{value}{unit}</Text>
          <ActionButton label="+" accessibilityLabel={"Increase " + label} onPress={() => adjust(step)} disabled={value >= max} />
        </View>
      </View>;
    })}
    <ActionButton label="Reset simulation" onPress={() => change(pendulumDefaults)} />
    <SaveRun run={run} editName={false} />
    <RunInspector run={run} analysis={SelectionReport} />
  </View>;
}

const styles = StyleSheet.create({
  stage: { backgroundColor: c.panel, borderRadius: 18, padding: 18, gap: 6 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  title: { color: c.light, fontWeight: "600", fontSize: 21, letterSpacing: -0.6 },
  caption: { fontSize: 14, color: c.dim, fontVariant: ["tabular-nums"] },
  number: { fontSize: 15, fontWeight: "600", color: c.amber, fontVariant: ["tabular-nums"] },
  play: { backgroundColor: c.amber, minHeight: 44, paddingHorizontal: 22, justifyContent: "center", borderRadius: 10 },
  playLabel: { color: c.ink, fontWeight: "600", fontSize: 16 },
  label: { fontSize: 17, fontWeight: "500", color: c.ink },
  value: { minWidth: 84, textAlign: "center", fontSize: 16, color: c.ink, fontVariant: ["tabular-nums"] },
});
