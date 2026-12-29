import { useState } from "react";
import { Text, View } from "react-native";
import { Button } from "./Button.js";
import { layout } from "./theme.js";

export function ChannelPicker<K extends string>({ channels, selected, label, onSelect }: {
  channels: K[]; selected: K; label: string; onSelect: (key: K) => void;
}) {
  const [expanded, expand] = useState(false);
  const compact = channels.length > 4;
  return <>
    {compact && <View style={layout.axis}>
      <Text style={[layout.label, { flex: 1, alignSelf: "center" }]}>{label}</Text>
      <Button label={expanded ? "Close" : "Channels"} onPress={() => expand(!expanded)} />
    </View>}
    {channels.length > 1 && (!compact || expanded) && <View style={layout.row}>{channels.map(key =>
      <Button key={key} label={key} selected={key === selected} onPress={() => { onSelect(key); expand(false); }} />)}</View>}
    {!compact && <Text style={layout.label}>{label}</Text>}
  </>;
}
