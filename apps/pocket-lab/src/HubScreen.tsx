import { useEffect, useState } from "react";
import { AppState, StyleSheet, Text, View } from "react-native";
import { Accelerometer, Gyroscope, Magnetometer } from "expo-sensors";
import type { Instrument } from "@anksharskarp/sensor-atlas-core";
import { ActionButton, instrumentColors as c, InstrumentPanel, RunInspector, useInstrumentRevision } from "@anksharskarp/sensor-atlas-react-native";
import { connectHub, sensors, sources, type Source } from "./hub";
import { SaveRun } from "./SavedRuns";
import { SelectionReport } from "./SelectionReport";

const devices = { acceleration: Accelerometer, rotation: Gyroscope, field: Magnetometer };

export function HubScreen({ lab, simulate }: { lab: Instrument; simulate: () => void }) {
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

  const ready = enabled && sources.find(key => status[key] === "Live");
  return <View style={{ gap: 14 }}>
    <Text style={styles.description}>Record available sensors together. Each keeps its own clock and reports three axes and a magnitude.</Text>
    <View style={styles.panel}>
      {sources.map(key => {
        const { label, unit } = sensors[key];
        const current = enabled && status[key] === "Live" ? lab.readings(key).at(-1) : undefined;
        const { segment, observedHz } = lab.diagnostics(key);
        const reading = current?.segment === segment ? current.value : undefined;
        return <View key={key} style={styles.line}>
          <View style={{ gap: 4 }}>
            <Text style={styles.name}>{label}</Text>
            <Text style={styles.detail}>{key} · {observedHz && enabled ? observedHz.toFixed(1) + " Hz" : unit}</Text>
          </View>
          {reading !== undefined ? <Text style={styles.number}>{reading.toFixed(3)} {unit}</Text>
            : <Text style={styles.detail}>{!enabled ? "Disconnected" : current ? "Waiting for data" : status[key] ?? "Checking…"}</Text>}
        </View>;
      })}
    </View>
    <ActionButton primary label={enabled ? "Disconnect sensors" : "Connect sensors"} onPress={() => {
      setStatus({});
      enable(!enabled);
    }} />
    {!ready && <ActionButton label="Try simulated phone" onPress={simulate} />}
    {ready && <>
      <Text>Stop collection</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {[undefined, 10, 60].map(seconds => <ActionButton key={seconds ?? 0}
          label={seconds ? seconds + " s" : "Manually"} disabled={lab.collecting}
          selected={seconds === duration} onPress={() => setDuration(seconds)} />)}
      </View>
      <InstrumentPanel instrument={lab} initialChannel={ready} durationSeconds={duration} analysis={SelectionReport} runName="Sensor hub" />
    </>}
    {!ready && lab.lastRun && <RunInspector run={lab.lastRun} analysis={SelectionReport} />}
    {!lab.collecting && lab.lastRun && <SaveRun run={lab.lastRun} />}
  </View>;
}

const styles = StyleSheet.create({
  description: { fontSize: 16, lineHeight: 23, color: c.secondary },
  panel: { paddingHorizontal: 16, backgroundColor: c.panel, borderRadius: 14 },
  line: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between",
    gap: 8, paddingVertical: 18, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.divider },
  name: { color: c.light, fontSize: 17, fontWeight: "500" },
  number: { color: c.amber, fontSize: 19, fontWeight: "600", fontVariant: ["tabular-nums"] },
  detail: { color: c.dim, fontSize: 14, fontVariant: ["tabular-nums"] },
});
