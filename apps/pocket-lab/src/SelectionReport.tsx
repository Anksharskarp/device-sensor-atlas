import { useState } from "react";
import { Text, View } from "react-native";
import { ActionButton, IntegralReport, PeriodReport, StatisticsReport, type SelectionProps } from "@anksharskarp/sensor-atlas-react-native";
import { GateReport } from "./GateReport";
import { measureEnergy } from "./instruments/power";

const reports = { Summary, "Statistics and fit": StatisticsReport, "Timing gate": GateReport };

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

function Summary(props: SelectionProps) {
  const { channel, readings, a, b } = props;
  if (channel.quantity === "angularVelocity" || (channel.quantity === "angle" || channel.quantity === "voltage") && channel.clock === "model") return <PeriodReport {...props} />;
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
