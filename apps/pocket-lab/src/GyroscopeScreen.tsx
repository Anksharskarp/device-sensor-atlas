import { useEffect, useState } from "react";
import { AppState, Text, View } from "react-native";
import { Gyroscope } from "expo-sensors";
import { createInstrument, type Instrument } from "@anksharskarp/sensor-atlas-core";
import { ActionButton, InstrumentPanel, RunInspector, useInstrumentRevision } from "@anksharskarp/sensor-atlas-react-native";
import { connectGyroscope, type Axis } from "./gyroscope";

import { SaveRun } from "./SavedRuns";
import { SelectionReport } from "./SelectionReport";

const channel = { quantity: "angularVelocity", unit: "rad/s", clock: "phone" };

export function createGyroscope() {
  return createInstrument({ channels: {
    x: { ...channel, axis: "x" }, y: { ...channel, axis: "y" }, z: { ...channel, axis: "z" },
  } });
}

export function GyroscopeScreen({ lab, simulate }: { lab: Instrument<Axis>; simulate: () => void }) {
  useInstrumentRevision(lab);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let disconnect: (() => void) | undefined;
    function update(state: string) {
      if (state === "active") {
        if (!disconnect) {
          setError("");
          disconnect = connectGyroscope(Gyroscope, lab, setError, () => setReady(true));
        }
      } else if (state === "background") {
        disconnect?.();
        disconnect = undefined;
        setReady(false);
        lab.disarm();
        if (lab.collecting) lab.stop();
      }
    }
    if (AppState.currentState) update(AppState.currentState);
    const listener = AppState.addEventListener("change", update);
    return () => {
      listener.remove();
      disconnect?.();
      lab.disarm();
      if (lab.collecting) lab.stop();
    };
  }, [lab, attempt]);
  return <View style={{ gap: 14 }}>
    {ready ? <InstrumentPanel threshold analysis={SelectionReport} instrument={lab} runName="Gyroscope" /> : <>
      <Text accessibilityLiveRegion="polite" style={{ fontSize: 17 }}>{error || "Waiting for motion readings…"}</Text>
      {error && <ActionButton label="Try again" onPress={() => retry(n => n + 1)} />}
      <ActionButton primary label="Try simulated phone" onPress={simulate} />
      {lab.lastRun && <RunInspector run={lab.lastRun} analysis={SelectionReport} />}
    </>}
    {!lab.collecting && <SaveRun run={lab.lastRun} />}
  </View>;
}
