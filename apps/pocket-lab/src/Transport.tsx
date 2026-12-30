import { useEffect, useState, type RefObject, useRef } from "react";
import { AccessibilityInfo, AppState, Pressable, StyleSheet, View, type GestureResponderEvent } from "react-native";
import Svg, { Path } from "react-native-svg";
import type { Reading } from "@anksharskarp/sensor-atlas-core";
import { instrumentColors as c } from "@anksharskarp/sensor-atlas-react-native";
import { playbackIndex } from "./playback";

function Timeline({ index, last, text, seek }: { index: number; last: number; text: string; seek: (index: number) => void }) {
  const width = useRef(0);
  function move(event: GestureResponderEvent) {
    if (width.current) seek(playbackIndex(event.nativeEvent.locationX, width.current, last));
  }
  return <View accessible accessibilityRole="adjustable" accessibilityLabel="Playback time"
    accessibilityValue={{ min: 0, max: last, now: index, text }}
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

export function usePlayback(samples: readonly Reading[], position: RefObject<number>, reading?: (index: number) => string) {
  const [index, setIndex] = useState(() => position.current);
  const [playing, play] = useState(false);
  const last = samples.length - 1;

  function describe(i: number) {
    const time = samples[i].t.toFixed(2) + " seconds";
    return reading ? time + ", " + reading(i) : time;
  }
  function show(next: number) {
    position.current = next;
    setIndex(next);
  }
  function seek(next: number, announce = true) {
    play(false);
    const i = Math.min(last, Math.max(0, next));
    show(i);
    if (announce) AccessibilityInfo.announceForAccessibility(describe(i));
  }
  useEffect(() => {
    if (!playing) return;
    const start = performance.now() - samples[position.current].t * 1000;
    let frame = requestAnimationFrame(tick);
    function tick(time: number) {
      const next = playbackIndex((time - start) / 1000, samples[last].t, last);
      show(next);
      if (next === last) play(false);
      else frame = requestAnimationFrame(tick);
    }
    const subscription = AppState.addEventListener("change", state => { if (state !== "active") play(false); });
    return () => { cancelAnimationFrame(frame); subscription.remove(); };
  }, [playing, samples, position, last]);

  const controls = (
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
      <Timeline index={index} last={last} text={describe(index)} seek={i => seek(i, false)} />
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
  );
  return { index, controls, seek };
}

const styles = StyleSheet.create({
  transport: { flexDirection: "row", alignItems: "center" },
  pressed: { opacity: 0.65 },
  play: { backgroundColor: c.light, width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22 },
  step: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  track: { flex: 1, height: 44, justifyContent: "center", marginLeft: 20, marginRight: 12 },
  rail: { height: 2, backgroundColor: c.grid, flexDirection: "row", alignItems: "center" },
  fill: { backgroundColor: c.amber, height: 2 },
  thumb: { width: 12, height: 12, marginLeft: -6, borderRadius: 6, backgroundColor: c.light },
});
