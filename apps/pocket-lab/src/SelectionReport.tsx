import { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { analyzeInterval } from "@anksharskarp/sensor-atlas-core";
import { ActionButton, IntegralReport, PeriodReport, type SelectionProps } from "@anksharskarp/sensor-atlas-react-native";
import { GateReport } from "./GateReport";
import { measureEnergy } from "./instruments/power";

const reports = { Summary, "Statistics and fit": Statistics, "Timing gate": GateReport };

export function SelectionReport(props: SelectionProps) {
  const [report, show] = useState<keyof typeof reports>("Summary");
  const Report = reports[report];
  return <View style={{ gap: 8 }}>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {(Object.keys(reports) as (keyof typeof reports)[]).map(name =>
        <ActionButton key={name} label={name} selected={report === name} onPress={() => show(name)} />)}
    </View>
    <Report {...props} />
  </View>;
}

function Statistics({ readings, a, b, channel: { unit } }: SelectionProps) {
  const result = useMemo(() => analyzeInterval(readings, a.segment, a.t, b.t), [readings, a, b]);
  if (!result) return <Text>No samples between the cursors.</Text>;
  const { rms, standardDeviation, fit } = result;
  const format = (value: number) => Number(value.toPrecision(6));
  return <View style={{ gap: 6 }}>
    <Text>Root mean square {format(rms)} {unit}</Text>
    {standardDeviation !== null && <Text>Sample standard deviation {format(standardDeviation)} {unit}</Text>}
    <Text accessibilityRole="header">Linear fit against source time</Text>
    {fit ? <>
      <Text style={{ fontSize: 25, fontVariant: ["tabular-nums"] }}>Slope {format(fit.slope)} {unit} per second</Text>
      <Text>Intercept at 0 s {format(fit.intercept)} {unit}</Text>
      <Text>{fit.rSquared === null ? "R² is undefined for a constant signal." : "R² " + format(fit.rSquared)}</Text>
    </> : <Text>{readings.length < 2 ? "Select two distinct sample times." : "The fit is outside the numeric range."}</Text>}
  </View>;
}

function Summary(props: SelectionProps) {
  const { channel, readings, a, b } = props;
  if (channel.quantity === "angularVelocity") return <PeriodReport {...props} />;
  if (channel.quantity !== "power" || channel.unit !== "W") return <IntegralReport {...props} />;
  const result = measureEnergy(readings, a.segment, a.t, b.t);
  return <View style={{ gap: 4 }}>
    <Text>Energy between cursors</Text>
    {result ? <>
      <Text style={{ fontSize: 30, fontVariant: ["tabular-nums"] }}>{result.wattHours.toFixed(3)} Wh</Text>
      <Text>{result.meanWatts.toFixed(2)} W time mean over {result.coveredSeconds.toFixed(2)} s</Text>
    </> : <Text>Select two distinct sample times.</Text>}
  </View>;
}
