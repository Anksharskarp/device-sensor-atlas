import { useEffect, useState } from "react";
import { AppState, Text, View } from "react-native";
import { Accelerometer, Gyroscope, Magnetometer } from "expo-sensors";
import type { Instrument } from "@anksharskarp/sensor-atlas-core";
import { ActionButton, InstrumentPanel, RunInspector, useInstrumentRevision } from "@anksharskarp/sensor-atlas-react-native";
import { connectHub, sensors, sources, type Source } from "./hub";
import { SaveRun } from "./SavedRuns";
import { SelectionReport } from "./SelectionReport";

const devices = { acceleration: Accelerometer, rotation: Gyroscope, field: Magnetometer };

export function HubScreen({ lab }: { lab: Instrument }) {
  const [enabled, enable] = useState(false);
  const [status, setStatus] = useState<Partial<Record<Source, string>>>({});
  const [duration, setDuration] = useState<number>();
  useInstrumentRevision(lab);
  useEffect(() => {
    if (!enabled) return;
    const disconnect = connectHub(lab, devices, (key, state) => setStatus(old => ({ ...old, [key]: state })));
    const listener = AppState.addEventListener("change", state => {
      if (state === "background") {
        disconnect();
        enable(false);
      }
    });
    return () => { listener.remove(); disconnect(); };
  }, [lab, enabled]);

  const ready = enabled && sources.some(key => status[key] === "Live");
  return <View style={{ gap: 14 }}>
    <Text>Record all available sensors together. Each source has its own clock. Select a magnitude or an axis to inspect it.</Text>
    {sources.map(key => {
      const { label, unit } = sensors[key];
      const current = enabled && status[key] === "Live" ? lab.readings(key).at(-1) : undefined;
      return <View key={key}>
        <Text style={{ fontSize: 17, fontWeight: "600" }}>{label} · {key}</Text>
        <Text style={{ fontVariant: ["tabular-nums"] }}>{current && current.segment === lab.diagnostics(key).segment
          ? current.value.toFixed(3) + " " + unit
          : enabled ? status[key] ?? "Checking…" : "Disconnected"}</Text>
      </View>;
    })}
    <ActionButton primary label={enabled ? "Disconnect sensors" : "Connect sensors"} onPress={() => {
      setStatus({});
      enable(!enabled);
    }} />
    {ready && <>
      <Text>Stop collection</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {[undefined, 10, 60].map(seconds => <ActionButton key={seconds ?? 0}
          label={seconds ? seconds + " s" : "Manually"} disabled={lab.collecting}
          selected={seconds === duration} onPress={() => setDuration(seconds)} />)}
      </View>
      <InstrumentPanel instrument={lab} durationSeconds={duration} analysis={SelectionReport} runName="Sensor hub" />
    </>}
    {!ready && lab.lastRun && <RunInspector run={lab.lastRun} analysis={SelectionReport} />}
    {!lab.collecting && lab.lastRun && <SaveRun run={lab.lastRun} />}
  </View>;
}
