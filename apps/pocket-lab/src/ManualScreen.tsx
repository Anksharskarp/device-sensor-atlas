import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { Alert, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { getDocumentAsync } from "expo-document-picker";
import { File } from "expo-file-system";
import type { Run } from "@anksharskarp/sensor-atlas-core";
import { ActionButton, instrumentColors as c, RunInspector } from "@anksharskarp/sensor-atlas-react-native";
import { emptyTable, manualRun, type ManualTable } from "./manual";
import { SaveRun } from "./SavedRuns";
import { SelectionReport } from "./SelectionReport";

const fields = [["name", "Run name"], ["quantity", "Quantity"], ["unit", "Unit"]] as const;

export function ManualScreen({ table, setTable, onNavigate }: {
  table: ManualTable; setTable: Dispatch<SetStateAction<ManualTable>>; onNavigate: () => void;
}) {
  const [run, setRun] = useState<Run>();
  const [error, setError] = useState("");
  const csv = table.source === "csv";
  const [loading, setLoading] = useState(false);
  const pending = useRef(false);
  useEffect(onNavigate, [onNavigate, run]);
  useEffect(() => () => { pending.current = false; }, []);
  async function chooseFile() {
    if (pending.current) return;
    pending.current = true;
    setLoading(true);
    setError("");
    try {
      const result = await getDocumentAsync({
        type: ["text/csv", "text/comma-separated-values", "text/plain", "application/vnd.ms-excel"],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !pending.current) return;
      const { name, uri } = result.assets[0];
      const file = new File(uri);
      if (file.size > 16 * 1024 * 1024) throw new Error("Choose a CSV file up to 16 MB. Split larger recordings by segment.");
      const text = await file.text();
      if (pending.current) change(draft => ({ ...draft, file: { name, text }, name: draft.name.trim() || name.replace(/\.csv$/i, "") }));
    } catch (e) {
      if (pending.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (pending.current) setLoading(false);
      pending.current = false;
    }
  }
  function inspect() {
    try {
      setRun(manualRun(table));
      Keyboard.dismiss();
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error));
    }
  }
  function change(update: (draft: ManualTable) => ManualTable) {
    setError("");
    setTable(update);
  }
  if (run) return <View style={{ gap: 12 }}>
    <ActionButton label="Edit table" onPress={() => setRun(undefined)} />
    <RunInspector run={run} analysis={SelectionReport} />
    <SaveRun run={run} editName={false} />
  </View>;
  return <View style={{ gap: 14 }}>
    <View style={[styles.row, { flexWrap: "wrap" }]}>
      {(["rows", "csv"] as const).map(source => <ActionButton key={source} label={source === "rows" ? "Enter rows" : "Import CSV"}
        selected={source === table.source} disabled={loading} onPress={() => change(draft => ({ ...draft, source }))} />)}
    </View>
    <Text>{csv ? "Choose a file or paste a table. Supply its quantity and unit below." : "Enter readings in time order. Your draft stays here while the app is open."}</Text>
    {csv && <View style={{ gap: 8 }}>
      <Text style={styles.format}>time_s,value   or   segment,time_s,value</Text>
      {table.file ? <>
        <Text>{table.file.name}</Text>
        <ActionButton label="Remove file" onPress={() => change(draft => ({ ...draft, file: undefined }))} />
      </> : <>
        <ActionButton label={loading ? "Reading file…" : "Choose CSV file"} disabled={loading} onPress={chooseFile} />
        <TextInput accessibilityLabel="CSV readings" placeholder={"time_s,value\n0,12\n1,18"} multiline
          keyboardType="default" autoCorrect={false} autoCapitalize="none" textAlignVertical="top"
          style={[styles.input, styles.format, { height: 112 }]} value={table.csv}
          onChangeText={text => change(draft => ({ ...draft, csv: text }))} />
      </>}
    </View>}
    {fields.map(([key, label]) => <View key={key} style={{ gap: 5 }}>
      <Text>{label}</Text>
      <TextInput style={styles.input} accessibilityLabel={label} value={table[key]}
        autoCapitalize="none" autoCorrect={false}
        onChangeText={text => change(draft => ({ ...draft, [key]: text }))} />
    </View>)}
    {csv ? <View style={{ gap: 5 }}>
      <Text>Source clock (optional)</Text>
      <TextInput style={styles.input} accessibilityLabel="Source clock" placeholder="csv" value={table.clock}
        autoCapitalize="none" autoCorrect={false} onChangeText={text => change(draft => ({ ...draft, clock: text }))} />
    </View> : <View style={{ gap: 6 }}>
      <View style={styles.row}>
        <Text style={styles.column}>Time (s)</Text>
        <Text style={styles.column}>{table.unit.trim() ? "Value (" + table.unit.trim() + ")" : "Value"}</Text>
        <View style={styles.remove} />
      </View>
      {table.rows.map((row, index) => <View key={index} style={styles.row}>
        {(["t", "value"] as const).map(key => <TextInput key={key}
          accessibilityLabel={`Row ${index + 1}, ${key === "t" ? "time in seconds" : "value " + table.unit}`}
          style={[styles.input, styles.column]} value={row[key]} keyboardType="numbers-and-punctuation"
          autoCapitalize="none" autoCorrect={false} onChangeText={text => change(draft => ({
            ...draft, rows: draft.rows.map((item, i) => i === index ? { ...item, [key]: text } : item),
          }))} />)}
        <Pressable accessibilityRole="button" accessibilityLabel={"Remove row " + (index + 1)}
          style={({ pressed }) => [styles.remove, pressed && { opacity: 0.6 }]} onPress={() => change(draft => ({
            ...draft, rows: draft.rows.filter((_, i) => i !== index),
          }))}><Text style={styles.minus}>−</Text></Pressable>
      </View>)}
    </View>}
    <View style={[styles.row, { flexWrap: "wrap" }]}>
      {!csv && <ActionButton label="Add row" onPress={() => change(draft => ({
        ...draft, rows: [...draft.rows, { t: "", value: "" }],
      }))} />}
      <ActionButton disabled={loading} label="Clear table" onPress={() => Alert.alert("Clear rows and CSV?", "Saved runs will stay on this device.", [
        { text: "Cancel", style: "cancel" },
        { text: "Clear", style: "destructive", onPress: () => change(emptyTable) },
      ])} />
    </View>
    {error ? <Text accessibilityRole="alert">{error}</Text> : null}
    <ActionButton primary label="Inspect table" disabled={loading} onPress={inspect} />
  </View>;
}

const styles = StyleSheet.create({
  format: { color: c.secondary, fontVariant: ["tabular-nums"] },
  input: { color: c.ink, padding: 12, backgroundColor: c.inset, borderRadius: 8, fontSize: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  column: { flex: 1, fontVariant: ["tabular-nums"] },
  remove: { width: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  minus: { color: c.secondary, fontSize: 22 },
});
