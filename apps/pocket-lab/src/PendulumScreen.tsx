import { useEffect, useMemo, useState } from "react";
import { AppState, Text, View } from "react-native";
import { createInstrument, createPendulumRun, createReplay, createSignalRun, signalShapes, type SignalShape, type Run } from "@anksharskarp/sensor-atlas-core";
import { ActionButton, InstrumentPanel, RunInspector, useInstrumentRevision } from "@anksharskarp/sensor-atlas-react-native";
import { SaveRun } from "./SavedRuns";
import { SelectionReport } from "./SelectionReport";

export function PendulumScreen() {
  const [model] = useState(createPendulumRun);
  return <Replay model={model} channel="rotation" name="Pendulum replay" />;
}

export function SignalScreen() {
  const [shape, setShape] = useState<SignalShape>("sine");
  const [frequency, setFrequency] = useState(1);
  const [amplitude, setAmplitude] = useState(2);
  const [offset, setOffset] = useState(0);
  const model = useMemo(() => createSignalRun({ shape, frequency, amplitude, offset }), [shape, frequency, amplitude, offset]);
  const row = { flexDirection: "row", flexWrap: "wrap", gap: 6 } as const;
  return <View style={{ gap: 10 }}>
    <Text>Simulated voltage · 200 Hz · 12 s</Text>
    <View style={row}>{signalShapes.map(option =>
      <ActionButton key={option} label={option} selected={shape === option} onPress={() => setShape(option)} />)}</View>
    {([
      ["Frequency", " Hz", [0.5, 1, 2, 5, 10], frequency, setFrequency],
      ["Peak amplitude", " V", [0.5, 1, 2, 5], amplitude, setAmplitude],
      ["Offset", " V", [-2, 0, 2, 5], offset, setOffset],
    ] as const).map(([label, unit, choices, value, select]) => <View key={label} style={{ gap: 6 }}>
      <Text>{label}</Text>
      <View style={row}>{choices.map(choice => <ActionButton key={choice} label={choice + unit}
        accessibilityLabel={label + " " + choice + unit} selected={value === choice} onPress={() => select(choice)} />)}</View>
    </View>)}
    <Replay key={model.name} model={model} channel="voltage" name={model.name} />
  </View>;
}

function Replay<K extends string>({ model, channel, name }: { model: Run<K>; channel: K; name: string }) {
  const [lab] = useState(() => createInstrument({ channels: model.channels }));
  const [playing, setPlaying] = useState(false);
  const [live, setLive] = useState(false);
  useInstrumentRevision(lab);

  useEffect(() => {
    if (!playing) return;
    const replay = createReplay(model.samples[channel], 0);
    const started = performance.now();
    function tick() {
      const batch = replay.takeUntil((performance.now() - started) / 1000);
      if (batch.length) lab.writeBatch(channel, batch);
      if (replay.done) setPlaying(false);
    }
    tick();
    const timer = setInterval(tick, 20);
    const state = AppState.addEventListener("change", next => {
      if (next === "background") setPlaying(false);
    });
    return () => {
      clearInterval(timer);
      state.remove();
      if (lab.collecting) lab.stop();
    };
  }, [playing, model, channel, lab]);

  function play() {
    lab.gap(channel);
    if (!lab.collecting) lab.start(name);
    setLive(true);
    setPlaying(true);
  }

  return <View style={{ gap: 8 }}>
    <ActionButton label={playing ? "End replay" : "Replay and collect"} onPress={playing ? () => setPlaying(false) : play} />
    {live && !playing && <ActionButton label="Inspect original model" onPress={() => setLive(false)} />}
    {live ? <InstrumentPanel analysis={SelectionReport} instrument={lab} runName={name} />
      : <RunInspector analysis={SelectionReport} run={model} />}
    <SaveRun run={live ? lab.lastRun : model} />
  </View>;
}
