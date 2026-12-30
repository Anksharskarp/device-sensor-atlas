import { useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import type { GestureResponderEvent } from "react-native";
import Svg, { Circle, G, Line, Polyline, Rect } from "react-native-svg";
import { traceEnvelope } from "@anksharskarp/sensor-atlas-core";
import type { Reading } from "@anksharskarp/sensor-atlas-core";
import { layout } from "./theme.js";
import { instrumentColors as c } from "./tokens.js";

export interface TracePlotProps {
  readings: readonly Reading[];
  segment: number;
  start: number;
  end: number;
  unit: string;
  /** A second segment already aligned to the same time axis and unit. */
  overlay?: { readings: readonly Reading[]; segment: number };
  cursors?: readonly number[];
  /** Highlight two acquired readings on this segment, even if the envelope omits them. */
  selection?: { a: Reading; b: Reading; active: "A" | "B" };
  onCursor?: (time: number) => void;
}

const height = 152;

export function TracePlot({ readings, segment, start, end, unit, overlay, cursors = [], selection, onCursor }: TracePlotProps) {
  const inset = selection ? 8 : 4;
  const [width, setWidth] = useState(1);
  const gesture = useRef<{ x: number; y: number; direction?: "horizontal" | "vertical" }>({ x: 0, y: 0 });
  const lines = useMemo(() => {
    const lines: { points: Reading[]; color: string }[] = [
      { points: traceEnvelope(readings, segment, start, end, width), color: c.signal },
    ];
    if (overlay) lines.push({ points: traceEnvelope(overlay.readings, overlay.segment, start, end, width), color: c.blue });
    return lines;
  }, [readings, segment, start, end, width, overlay]);
  let min = Infinity, max = -Infinity;
  for (const { points } of lines) for (const sample of points) {
    min = Math.min(min, sample.value);
    max = Math.max(max, sample.value);
  }
  const x = (time: number) => inset + (time - start) / (end - start) * Math.max(1, width - 2 * inset);
  const y = (value: number) => max === min ? height / 2 : inset + (max - value) / (max - min) * (height - 2 * inset);
  const interval = selection && min <= max && [selection.a, selection.b].every(p => p.segment === segment && p.t >= start && p.t <= end)
    ? selection : undefined;
  const scale = (value: number) => interval ? Number(value.toPrecision(6)) : value.toFixed(2);
  function marker(label: "A" | "B") {
    if (!interval) return null;
    const point = label === "A" ? interval.a : interval.b;
    const color = label === "A" ? c.onField : c.blue;
    return <G x={x(point.t)}>
      <Line y2={height} stroke={color} strokeDasharray={label === "B" ? "4 3" : undefined} />
      {label === interval.active && <Circle cy={y(point.value)} r={7} stroke={color} fill={c.field} />}
      <Circle cy={y(point.value)} r={4.5} fill={color} stroke={c.field} />
    </G>;
  }
  function touch({ nativeEvent }: GestureResponderEvent, released: boolean) {
    const startPoint = gesture.current;
    const dx = Math.abs(nativeEvent.pageX - startPoint.x);
    const dy = Math.abs(nativeEvent.pageY - startPoint.y);
    if (!startPoint.direction && Math.max(dx, dy) >= 6) startPoint.direction = dx > dy ? "horizontal" : "vertical";
    if (startPoint.direction === "vertical" || (!released && !startPoint.direction)) return;
    const fraction = (nativeEvent.locationX - inset) / Math.max(1, width - 2 * inset);
    onCursor?.(start + Math.max(0, Math.min(1, fraction)) * (end - start));
  }
  return (
    <View style={layout.scope}>
      <View style={layout.row}>
        <Text style={[layout.scaleLabel, { flexGrow: 1, flexShrink: 1 }]}>{min <= max ? scale(min) + " to " + scale(max) + " " + unit : "Waiting for samples"}</Text>
        {overlay && <>
          <Text accessibilityLabel="A, solid line" style={[layout.scaleLabel, { color: c.signal }]}>━━ A</Text>
          <Text accessibilityLabel="B, dashed line" style={[layout.scaleLabel, { color: c.blue }]}>┅┅ B</Text>
        </>}
      </View>
      <View onLayout={e => setWidth(Math.max(1, Math.floor(e.nativeEvent.layout.width)))}
        onStartShouldSetResponder={() => !!onCursor}
        onResponderGrant={({ nativeEvent }) => { gesture.current = { x: nativeEvent.pageX, y: nativeEvent.pageY }; }}
        onResponderMove={event => touch(event, false)} onResponderRelease={event => touch(event, true)}>
        <View pointerEvents="none">
          <Svg width="100%" height={height} accessible={false}>
            {interval && <Rect x={x(Math.min(interval.a.t, interval.b.t))} width={Math.abs(x(interval.a.t) - x(interval.b.t))}
              height={height} fill={c.signal} opacity={0.055} />}
            {[0.25, 0.5, 0.75].map(fraction => <Line key={fraction} x1={width * fraction} x2={width * fraction}
              y1={0} y2={height} stroke={c.grid} strokeDasharray="2 5" />)}
            <Line x1={0} x2={width} y1={height - 1} y2={height - 1} stroke={c.grid} />
            {min < 0 && max > 0 && <Line x1={0} x2={width} y1={y(0)} y2={y(0)} stroke={c.grid} />}
            {lines.map(({ points, color }, i) => points.length === 1
              ? <Circle key={color} cx={x(points[0].t)} cy={y(points[0].value)} r={3} fill={color} />
              : <Polyline key={color} fill="none" stroke={color} strokeWidth={2} strokeDasharray={i ? "6 3" : undefined}
                points={points.map(p => x(p.t) + "," + y(p.value)).join(" ")} />)}
            {cursors.map((t, i) => <Line key={i} x1={x(t)} x2={x(t)} y1={0} y2={height} stroke={c.onField} strokeDasharray={i ? "2 3" : "7 3"} />)}
            {interval && marker(interval.active === "A" ? "B" : "A")}
            {interval && marker(interval.active)}
          </Svg>
        </View>
      </View>
      <View style={[layout.axis, { flexWrap: "wrap" }]}>
        <Text style={layout.scaleLabel}>{interval ? start : start.toFixed(2)} s</Text>
        <Text style={layout.scaleLabel}>{interval ? end : end.toFixed(2)} s</Text>
      </View>
    </View>
  );
}
