import { useRef, useState } from "react";
import { StyleSheet, Text, View, type GestureResponderEvent } from "react-native";
import Svg, { Path } from "react-native-svg";
import { mono } from "./theme.js";
import { instrumentColors as c } from "./tokens.js";

const spacing = 12;

export function SampleScale({ index, count, low, high, reading, onChange }: {
  index: number; count: number; low: number; high: number; reading: string; onChange: (index: number) => void;
}) {
  const [width, resize] = useState(0);
  const drag = useRef({ index, x: 0, y: 0, horizontal: false });
  const radius = Math.floor((width - 1) / (2 * spacing));
  let ticks = "";
  for (let i = Math.max(low, index - radius); i <= Math.min(high, index + radius); i++) {
    const x = width / 2 + (i - index) * spacing;
    ticks += "M" + x + " 14v" + ((i + 1) % 5 === 0 ? -11 : -6);
  }
  function scrub({ nativeEvent }: GestureResponderEvent) {
    const start = drag.current;
    const dx = start.x - nativeEvent.pageX;
    if (!start.horizontal && Math.abs(dx) <= Math.abs(start.y - nativeEvent.pageY)) return;
    if (Math.abs(dx) >= spacing / 2) start.horizontal = true;
    if (start.horizontal) onChange(Math.max(low, Math.min(high, start.index + Math.round(dx / spacing))));
  }
  return <View accessible accessibilityRole="adjustable" accessibilityLabel={"Sample " + (index + 1) + " of " + count}
    accessibilityValue={{ min: low + 1, max: high + 1, now: index + 1, text: reading }}
    accessibilityState={{ disabled: low === high }}
    accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
    onAccessibilityAction={({ nativeEvent }) => {
      if (nativeEvent.actionName === "increment" && index < high) onChange(index + 1);
      if (nativeEvent.actionName === "decrement" && index > low) onChange(index - 1);
    }}
    style={styles.track} onLayout={event => resize(event.nativeEvent.layout.width)}
    onStartShouldSetResponder={() => low < high}
    onResponderGrant={({ nativeEvent }) => {
      drag.current = { index, x: nativeEvent.pageX, y: nativeEvent.pageY, horizontal: false };
    }}
    onResponderMove={scrub} onResponderRelease={scrub}>
    <View pointerEvents="none">
      <Text style={styles.count}>{index + 1} of {count}</Text>
      <Svg width="100%" height={15} accessible={false}>
        <Path d={ticks} stroke={c.dim} />
        <Path d={"M" + width / 2 + " 0v14"} stroke={c.amber} strokeWidth={3} />
      </Svg>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  track: { flex: 1, minHeight: 50, justifyContent: "center" },
  count: { color: c.onField, fontSize: 14, textAlign: "center", fontFamily: mono, marginBottom: 4 },
});
