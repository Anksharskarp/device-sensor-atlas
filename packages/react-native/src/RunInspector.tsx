import { useState } from "react";
import { Text, View } from "react-native";
import type { Reading, Run } from "@anksharskarp/sensor-atlas-core";
import { ChannelPicker } from "./ChannelPicker.js";
import { EditSheet, type SaveCopy } from "./EditSheet.js";
import { SampleInspector, type CursorPair, type SelectionAnalysis } from "./SampleInspector.js";
import { layout } from "./theme.js";

export function RunInspector<K extends string>({ run, analysis, initialChannel, initialReading, onSaveCopy }: {
  run: Run<K>; analysis?: SelectionAnalysis; initialChannel?: K;
  /** Place cursor A at a reading from the opening channel's samples array. */
  initialReading?: Reading;
  /** Enable editing. Resolve after storing a new copy, or reject to keep the editor open. */
  onSaveCopy?: SaveCopy<K>;
}) {
  const keys = Object.keys(run.channels) as K[];
  const [chosen, choose] = useState<{ run: Run<K>; key: K }>();
  const [editing, edit] = useState<{ run: Run<K>; key: K; pair: CursorPair }>();
  if (editing && editing.run !== run) edit(undefined);
  const preferred = initialChannel ?? run.trigger?.channel;
  const first = preferred && run.samples[preferred]?.length ? preferred : keys.find(k => run.samples[k].length) ?? keys[0];
  const key = chosen?.run === run ? chosen.key : first;
  return (
    <View style={layout.panel}>
      <Text accessibilityRole="header" style={layout.heading}>{run.name}</Text>
      <ChannelPicker channels={keys} selected={key} label={key + " · " + run.channels[key].unit}
        onSelect={k => choose({ run, key: k })} />
      {run.trigger?.channel === key && <Text style={layout.label}>Triggered at {run.trigger.t.toFixed(3)} s · {run.trigger.edge} through {run.trigger.level} {run.channels[key].unit} · Segment {run.trigger.segment}</Text>}
      <SampleInspector key={key} analysis={analysis} readings={run.samples[key]} channelKey={key} channel={run.channels[key]}
        initialReading={key === first ? initialReading : undefined}
        onEdit={onSaveCopy ? pair => edit({ run, key, pair }) : undefined} />
      {editing?.run === run && onSaveCopy && <EditSheet run={run} channelKey={editing.key} pair={editing.pair}
        save={onSaveCopy} close={() => edit(undefined)} />}
    </View>
  );
}
