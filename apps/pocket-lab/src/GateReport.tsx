import { useMemo, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { measurePulses, type GateOptions } from "@anksharskarp/sensor-atlas-core";
import { ActionButton, instrumentColors, type SelectionProps } from "@anksharskarp/sensor-atlas-react-native";

export function GateReport({ readings, channel, a }: SelectionProps) {
  const [level, change] = useState("");
  const [polarity, select] = useState<GateOptions["polarity"]>("high");
  const [index, choose] = useState(0);
  const pulses = useMemo(() => level.trim() && Number.isFinite(Number(level))
    ? measurePulses(readings, { segment: a.segment, level: Number(level), polarity })
    : null, [level, a.segment, polarity, readings]);
  const selected = Math.min(index, (pulses?.length ?? 0) - 1);
  const pulse = pulses?.[selected];
  return <View style={{ gap: 8 }}>
    <Text>Gate level in {channel.unit}</Text>
    <TextInput accessibilityLabel={"Gate level in " + channel.unit} value={level}
      autoCorrect={false} placeholder="Enter a threshold" onChangeText={value => { change(value); choose(0); }}
      style={{ padding: 12, backgroundColor: instrumentColors.inset, borderRadius: 8 }} />
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {(["high", "low"] as const).map(side => <ActionButton key={side} label={side === "high" ? "High pulse" : "Low pulse"}
        selected={polarity === side} onPress={() => { select(side); choose(0); }} />)}
    </View>
    {!pulses ? <Text>Enter a finite level to time a pulse.</Text>
      : !pulse ? <Text>Include both crossings between the cursors.</Text>
      : <>
        <Text style={{ fontSize: 25 }}>{Number(pulse.durationSeconds.toPrecision(6))} s</Text>
        <Text>Pulse {selected + 1} of {pulses.length} · Linear crossings at {pulse.enter.toFixed(5)} s and {pulse.exit.toFixed(5)} s</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <ActionButton label="Previous pulse" disabled={!selected} onPress={() => choose(selected - 1)} />
          <ActionButton label="Next pulse" disabled={selected === pulses.length - 1} onPress={() => choose(selected + 1)} />
        </View>
      </>}
  </View>;
}
