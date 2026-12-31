import { useRef, useState } from "react";
import { Alert, Keyboard, Modal, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { editRun, parseDecimal, type Reading, type Run, type RunEdit } from "@anksharskarp/sensor-atlas-core";
import { Button } from "./Button.js";
import { SampleInspector, type CursorPair } from "./SampleInspector.js";
import { layout } from "./theme.js";
import { instrumentColors as c } from "./tokens.js";

export type SaveCopy<K extends string> = (copy: Run<K>, channel: K, reading: Reading) => void | Promise<void>;
type Frame<K extends string> = { run: Run<K>; pair: CursorPair; note: string };
const modes = ["Point", "Range", "Calibrate"] as const;

function apply<K extends string>(run: Run<K>, key: K, pair: CursorPair, edit: RunEdit): Frame<K> {
  const copy = editRun(run, key, edit);
  const before = run.samples[key], after = copy.samples[key];
  const { a, b, active } = pair;
  switch (edit.kind) {
    case "replace":
    case "calibrate":
      return { run: copy, pair: { a: after[before.indexOf(a)], b: after[before.indexOf(b)], active },
        note: edit.kind === "replace" ? "Reading corrected" : "Calibration applied" };
    case "trim":
      return { run: copy, pair, note: "Kept " + after.length + " readings" };
    case "insert": {
      const sample = after.find(s => s.segment === edit.segment && s.t === edit.sample.t)!;
      return { run: copy, pair: { ...pair, [active === "A" ? "a" : "b"]: sample }, note: "Reading inserted" };
    }
    case "exclude": {
      const index = Math.min(before.indexOf(edit.a), before.indexOf(edit.b));
      const point = after[Math.min(index, after.length - 1)];
      const next = after.findIndex(s => s.segment > point.segment);
      const last = after[(next < 0 ? after.length : next) - 1];
      return { run: copy, pair: { a: point, b: last, active: "A" }, note: "Excluded " + (before.length - after.length) };
    }
  }
}

export function EditSheet<K extends string>({ run, channelKey, pair, save, close }: {
  run: Run<K>; channelKey: K; pair: CursorPair; save: SaveCopy<K>; close: () => void;
}) {
  const [history, setHistory] = useState<Frame<K>[]>([{ run, pair, note: "Original" }]);
  const [index, select] = useState(0);
  const [mode, choose] = useState<typeof modes[number]>("Point");
  const [draft, setDraft] = useState<[string, string]>();
  const [name, rename] = useState((run.name.trim() || "Run") + " · edited");
  const [error, report] = useState("");
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const { run: current, pair: initial, note } = history[index];
  const channel = current.channels[channelKey];
  const readings = current.samples[channelKey];
  const changed = current !== run;
  const locked = !!draft || saving;

  function cancel() {
    if (pending.current) return;
    if (!changed && !draft) return close();
    Alert.alert("Discard edits?", "Your original recording will stay unchanged.", [
      { text: "Keep editing", style: "cancel" }, { text: "Discard", style: "destructive", onPress: close },
    ]);
  }
  function show(next: number) {
    Keyboard.dismiss();
    report("");
    setDraft(undefined);
    select(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  function commit(selection: CursorPair, edit: RunEdit) {
    if (pending.current) return;
    try {
      const frame = apply(current, channelKey, selection, edit);
      // Bound retained arrays for long, high-rate captures.
      const recent = history.slice(Math.max(0, index - 9), index);
      recent.push({ ...history[index], pair: selection });
      setHistory([...recent, frame]);
      show(recent.length);
    } catch (e) {
      report(e instanceof Error ? e.message : String(e));
    }
  }
  async function finish() {
    if (pending.current || !changed || draft || !name.trim()) return;
    pending.current = true;
    setSaving(true);
    Keyboard.dismiss();
    try {
      await save({ ...current, name: name.trim() }, channelKey, initial.active === "A" ? initial.a : initial.b);
      close();
    } catch (e) {
      report("Couldn’t save the copy. " + (e instanceof Error ? e.message : String(e)));
      setSaving(false);
      pending.current = false;
    }
  }
  function tools(selection: CursorPair) {
    const { a, b, active } = selection;
    const at = active === "A" ? a : b;
    const calibrating = mode === "Calibrate";
    const fields: [string, string] = draft ?? (calibrating ? ["1", "0"] : [String(at.t), String(at.value)]);
    const [x, y] = fields.map(parseDecimal);
    const sample = { t: x, value: y };
    return <View style={layout.stack}>
      <View style={layout.row}>
        {modes.map(m => <Button key={m} label={m} selected={mode === m} disabled={locked && mode !== m}
          onPress={() => { report(""); choose(m); }} />)}
      </View>
      {mode === "Range" ? <>
        <Text style={layout.label}>Keep only A–B or exclude it, including both endpoints. An interior cut leaves a gap.</Text>
        <View style={layout.row}>
          <Button label="Keep A–B" disabled={saving || readings.length === Math.abs(readings.indexOf(a) - readings.indexOf(b)) + 1}
            onPress={() => commit(selection, { kind: "trim", a, b })} />
          <Button label="Exclude A–B" disabled={saving} onPress={() => commit(selection, { kind: "exclude", a, b })} />
        </View>
      </> : <>
        <View style={layout.row}>
          {(calibrating ? ["Gain", "Offset (" + channel.unit + ")"] : ["Time (s)", "Value (" + channel.unit + ")"]).map((label, i) =>
            <View key={label} style={styles.field}>
              <Text style={layout.label}>{label}</Text>
              <TextInput accessibilityLabel={label} style={styles.input} selectTextOnFocus returnKeyType="done" autoCorrect={false}
                keyboardType="numbers-and-punctuation" editable={!saving} value={fields[i]}
                onChangeText={text => { report(""); setDraft(i ? [fields[0], text] : [text, fields[1]]); }} />
            </View>)}
        </View>
        {calibrating && <Text style={layout.label}>Multiply every value in this channel by the gain, then add the offset.</Text>}
        <View style={layout.row}>
          {calibrating ? <>
            <Button primary label="Apply calibration" disabled={saving || (x === 1 && y === 0)}
              onPress={() => commit(selection, { kind: "calibrate", gain: x, offset: y })} />
            <Button label={"Zero at " + active} disabled={locked || at.value === 0}
              onPress={() => commit(selection, { kind: "calibrate", gain: 1, offset: -at.value })} />
          </> : <>
            <Button primary label={"Replace " + active} disabled={saving || (x === at.t && y === at.value)}
              onPress={() => commit(selection, { kind: "replace", at, sample })} />
            <Button label="Insert" disabled={saving || x === at.t}
              onPress={() => commit(selection, { kind: "insert", segment: at.segment, sample })} />
            {!draft && <Button label={"Exclude " + active} disabled={saving || readings.length === 1}
              onPress={() => commit(selection, { kind: "exclude", a: at, b: at })} />}
          </>}
          {draft && <Button label="Reset fields" onPress={() => { setDraft(undefined); report(""); Keyboard.dismiss(); }} />}
        </View>
      </>}
      {error ? <Text accessibilityRole="alert" style={layout.label}>{error}</Text> : null}
      {draft && <Text style={layout.caption}>Apply or reset the fields to move the cursors.</Text>}
      {changed && <>
        <Text style={layout.label}>Copy name</Text>
        <TextInput style={styles.input} accessibilityLabel="Copy name" value={name} onChangeText={rename} editable={!saving} />
      </>}
    </View>;
  }
  return <Modal presentationStyle="pageSheet" statusBarTranslucent onRequestClose={cancel} onAccessibilityEscape={cancel}>
    <SafeAreaProvider><SafeAreaView style={styles.sheet}>
      <View style={[layout.row, styles.header]}>
        <Button label="Cancel" onPress={cancel} disabled={saving} />
        <Text accessibilityRole="header" style={layout.heading}>Edit data</Text>
        <Button primary label={saving ? "Saving…" : "Save copy"} disabled={locked || !changed || !name.trim()} onPress={finish} />
      </View>
      <ScrollView ref={scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <View style={layout.row}>
          <View style={styles.field}>
            <Text style={layout.label}>{channelKey} · {channel.unit}</Text>
            <Text accessibilityLiveRegion="polite" style={layout.caption}>{note}</Text>
          </View>
          <Button label="Undo" disabled={locked || !index} onPress={() => show(index - 1)} />
          <Button label="Redo" disabled={locked || index === history.length - 1} onPress={() => show(index + 1)} />
        </View>
        <SampleInspector readings={readings} channelKey={channelKey} channel={channel} initialReading={initial.a}
          initialPair={initial} editor={tools} locked={locked} />
        <Text style={layout.label}>Only {channelKey} changes in the copy. The original and other channels keep their recorded values.
          {run.trigger?.channel === channelKey ? " The copy omits the original trigger." : ""}</Text>
      </ScrollView>
    </SafeAreaView></SafeAreaProvider>
  </Modal>;
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: c.paper },
  header: { padding: 12, justifyContent: "space-between", borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.rule },
  body: { gap: 12, padding: 16 },
  field: { flexGrow: 1, flexShrink: 1, flexBasis: 128, gap: 4 },
  input: { ...layout.label, fontVariant: ["tabular-nums"], padding: 12, minHeight: 46, borderRadius: 8, backgroundColor: c.inset },
});
