import { useMemo } from "react";
import { Text, View } from "react-native";
import { analyzeInterval } from "@anksharskarp/sensor-atlas-core";
import type { SelectionProps } from "./SampleInspector.js";
import { layout } from "./theme.js";

function format(value: number) {
  return Number(value.toPrecision(6));
}

export function StatisticsReport({ readings, a, b, channel: { unit } }: SelectionProps) {
  const result = useMemo(() => analyzeInterval(readings, a.segment, a.t, b.t), [readings, a, b]);
  if (!result) return <Text style={layout.label}>No samples between the cursors.</Text>;
  const { rms, standardDeviation, fit } = result;
  return <View style={layout.stack}>
    <Text accessibilityRole="header" style={layout.label}>Slope against source time</Text>
    {fit ? <>
      <Text style={layout.result}>{format(fit.slope)} {unit}/s</Text>
      <Text style={layout.label}>Intercept at 0 s · {format(fit.intercept)} {unit}</Text>
      <Text style={layout.label}>{fit.rSquared === null ? "R² is undefined for a constant signal." : "R² " + format(fit.rSquared)}</Text>
    </> : <Text style={layout.label}>{a.t === b.t ? "Select two distinct sample times." : "The fit is outside the numeric range."}</Text>}
    <Text style={layout.label}>Root mean square · {format(rms)} {unit}</Text>
    {standardDeviation !== null && <Text style={layout.label}>Sample standard deviation · {format(standardDeviation)} {unit}</Text>}
  </View>;
}
