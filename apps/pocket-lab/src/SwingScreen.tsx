import { memo, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from "react-native";
import Svg, { Circle, Ellipse, G, Line, Path, Polyline } from "react-native-svg";
import { createDampedPendulumRun, measurePeriod, pendulumDefaults } from "@anksharskarp/sensor-atlas-core";
import { ActionButton, instrumentColors as c, RunInspector } from "@anksharskarp/sensor-atlas-react-native";
import { playbackIndex } from "./playback";
import { SaveRun } from "./SavedRuns";
import { SelectionReport } from "./SelectionReport";

type Motion = ReturnType<typeof createDampedPendulumRun>["samples"];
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
    <Line x1={cursor} x2={cursor} y1={13} y2={110} stroke={c.light} strokeWidth={0.8} />
  </Svg>;
}

const period = (motion: Motion) => measurePeriod(motion.angle, { segment: 0 })!.periodSeconds.toFixed(3) + " s";

type Settings = { length: number; degrees: number; damping: number };

export function useSwing() {
  const [values, setValues] = useState<Settings>(pendulumDefaults);
  const position = useRef(0);
  const [revision, reset] = useState(0);
  const name = parameters.map(([key, , , , , unit]) => values[key] + unit).join(" · ");
  const run = useMemo(() => ({ ...createDampedPendulumRun(values), name: "Pendulum · " + name }), [values, name]);
  function change(next: Settings) {
    position.current = 0;
    setValues(next);
    reset(n => n + 1);
  }
  return { values, change, run, position, revision };
}

type Swing = ReturnType<typeof useSwing>;

function Timeline({ index, motion, seek }: { index: number; motion: Motion; seek: (index: number) => void }) {
  const width = useRef(0);
  const last = motion.angle.length - 1;
  function move(event: GestureResponderEvent) {
    if (width.current) seek(playbackIndex(event.nativeEvent.locationX, width.current, last));
  }
  return <View accessible accessibilityRole="adjustable" accessibilityLabel="Playback time"
    accessibilityValue={{ min: 0, max: last, now: index, text: motion.angle[index].t.toFixed(2) + " seconds" }}
    accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
    onAccessibilityAction={({ nativeEvent }) => {
      if (nativeEvent.actionName === "increment") seek(index + 1);
      if (nativeEvent.actionName === "decrement") seek(index - 1);
    }}
    style={styles.track} onLayout={event => { width.current = event.nativeEvent.layout.width; }}
    onStartShouldSetResponder={() => true} onResponderGrant={move} onResponderMove={move}>
    <View pointerEvents="none" style={styles.rail}>
      <View style={[styles.fill, { width: `${100 * index / last}%` }]} />
      <View style={styles.thumb} />
    </View>
  </View>;
}

export function Playback({ swing, open }: { swing: Swing; open?: () => void }) {
  const { values, run, position } = swing;
  const motion = run.samples;
  const [index, setIndex] = useState(() => position.current);
  const [playing, play] = useState(false);
  const measured = useMemo(() => period(motion), [motion]);
  const last = motion.angle.length - 1;

  function show(next: number) {
    position.current = next;
    setIndex(next);
  }
  function seek(next: number) {
    play(false);
    show(Math.min(last, Math.max(0, next)));
  }
  useEffect(() => {
    if (!playing) return;
    const start = performance.now() - motion.angle[position.current].t * 1000;
    let frame = requestAnimationFrame(tick);
    function tick(time: number) {
      const next = playbackIndex((time - start) / 1000, motion.angle[last].t, last);
      show(next);
      if (next === last) play(false);
      else frame = requestAnimationFrame(tick);
    }
    const subscription = AppState.addEventListener("change", state => { if (state !== "active") play(false); });
    return () => { cancelAnimationFrame(frame); subscription.remove(); };
  }, [playing, motion, position, last]);

  const chart = <Diagram motion={motion} index={index} length={values.length} />;
  return <View style={open ? styles.preview : styles.stage}>
    {open ? <Pressable accessibilityRole="button" accessibilityLabel="Pendulum motion" onPress={open}
      style={({ pressed }) => pressed && styles.pressed}>
      <View style={styles.row}>
        <Text style={styles.title}>Pendulum motion</Text>
        <Svg width={23} height={23} viewBox="0 0 24 24"><Path d="M5 19 19 5M6 5h13v13" stroke={c.amber} strokeWidth={1.8} fill="none" /></Svg>
      </View>
      {chart}
    </Pressable> : chart}
    <View style={styles.row}>
      <Text style={styles.number}>{motion.angle[index].value.toFixed(1)}°</Text>
      <Text style={[styles.number, { color: c.blue }]}>{motion.rotation[index].value.toFixed(2)} rad/s</Text>
      <Text style={styles.time}>{motion.angle[index].t.toFixed(2)} s</Text>
    </View>
    <View style={styles.transport}>
      <Pressable accessibilityRole="button" style={({ pressed }) => [styles.play, pressed && styles.pressed]}
        accessibilityLabel={playing ? "Pause" : index === last ? "Replay" : "Play"}
        onPress={() => {
          if (index === last) show(0);
          play(!playing);
        }}>
        <Svg width={20} height={20} viewBox="0 0 24 24" accessible={false}>
          <Path fill={c.ink} d={playing ? "M5 4h5v16H5zM14 4h5v16h-5z" : "M6 3l15 9-15 9z"} />
        </Svg>
      </Pressable>
      <Timeline index={index} motion={motion} seek={seek} />
      {([-1, 1] as const).map(direction => {
        const disabled = direction === -1 ? index === 0 : index === last;
        return <Pressable key={direction} accessibilityRole="button" disabled={disabled}
          accessibilityLabel={direction === -1 ? "Previous sample" : "Next sample"} accessibilityState={{ disabled }}
          style={({ pressed }) => [styles.step, pressed && styles.pressed]} onPress={() => seek(index + direction)}>
          <Svg width={21} height={21} viewBox="0 0 24 24" accessible={false}>
            <Path fill={disabled ? c.grid : c.light} d={direction === -1 ? "M4 5h2v14H4zM19 5 8 12l11 7z" : "M18 5h2v14h-2zM5 5l11 7-11 7z"} />
          </Svg>
        </Pressable>;
      })}
    </View>
    <View style={styles.row}>
      <Text style={styles.caption}>Simulation · {1 / motion.angle[1].t} Hz</Text>
      <Text style={styles.caption}>Period  <Text style={{ color: c.light }}>{measured}</Text></Text>
    </View>
  </View>;
}

const parameters = [
  ["length", "Length", 0.05, 0.25, 1.2, " m"],
  ["degrees", "Release", 5, 5, 45, "°"],
  ["damping", "Damping", 0.02, 0, 0.5, " s⁻¹"],
] as const;

export function SwingScreen({ swing }: { swing: Swing }) {
  const { values, change, run } = swing;
  return <View style={{ gap: 14 }}>
    <Playback key={swing.revision} swing={swing} />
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
  preview: { gap: 9, paddingVertical: 18, borderColor: c.divider, borderTopWidth: 1, borderBottomWidth: 1 },
  stage: { backgroundColor: c.panel, borderRadius: 14, padding: 16, gap: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  title: { color: c.light, fontWeight: "500", fontSize: 21, letterSpacing: -0.65 },
  caption: { fontSize: 14, color: c.dim, fontVariant: ["tabular-nums"] },
  number: { fontSize: 17, fontWeight: "600", color: c.amber, fontVariant: ["tabular-nums"] },
  time: { color: c.light, fontSize: 16, fontVariant: ["tabular-nums"] },
  transport: { flexDirection: "row", alignItems: "center" },
  pressed: { opacity: 0.65 },
  play: { backgroundColor: c.light, width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22 },
  step: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  track: { flex: 1, height: 44, justifyContent: "center", marginLeft: 20, marginRight: 12 },
  rail: { height: 2, backgroundColor: c.grid, flexDirection: "row", alignItems: "center" },
  fill: { backgroundColor: c.amber, height: 2 },
  thumb: { width: 12, height: 12, marginLeft: -6, borderRadius: 6, backgroundColor: c.light },
  label: { fontSize: 17, fontWeight: "500", color: c.ink },
  value: { minWidth: 84, textAlign: "center", fontSize: 16, color: c.ink, fontVariant: ["tabular-nums"] },
});
