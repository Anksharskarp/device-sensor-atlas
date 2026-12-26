import { useState, type Dispatch, type SetStateAction } from "react";
import { Alert, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { Run } from "@anksharskarp/sensor-atlas-core";
import { ActionButton, instrumentColors as c, RunInspector } from "@anksharskarp/sensor-atlas-react-native";
import { emptyTable, manualRun, type ManualTable } from "./manual";
import { SaveRun } from "./SavedRuns";
import { SelectionReport } from "./SelectionReport";

const fields = [["name", "Run name"], ["quantity", "Quantity"], ["unit", "Unit"]] as const;

export function ManualScreen({ table, setTable }: {
  table: ManualTable; setTable: Dispatch<SetStateAction<ManualTable>>;
}) {
  const [run, setRun] = useState<Run>();
  const [error, setError] = useState("");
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
    <Text>Enter readings in time order. Your draft stays here while the app is open.</Text>
    {fields.map(([key, label]) => <View key={key} style={{ gap: 5 }}>
      <Text>{label}</Text>
      <TextInput style={styles.input} accessibilityLabel={label} value={table[key]}
        autoCapitalize="none" autoCorrect={false}
        onChangeText={text => change(draft => ({ ...draft, [key]: text }))} />
    </View>)}
    <View style={{ gap: 6 }}>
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
    </View>
    <View style={[styles.row, { flexWrap: "wrap" }]}>
      <ActionButton label="Add row" onPress={() => change(draft => ({
        ...draft, rows: [...draft.rows, { t: "", value: "" }],
      }))} />
      <ActionButton label="Clear table" onPress={() => Alert.alert("Clear this draft?", "Saved runs will stay on this device.", [
        { text: "Cancel", style: "cancel" },
        { text: "Clear", style: "destructive", onPress: () => change(emptyTable) },
      ])} />
    </View>
    {error ? <Text accessibilityRole="alert">{error}</Text> : null}
    <ActionButton primary label="Inspect table" onPress={inspect} />
  </View>;
}

const styles = StyleSheet.create({
  input: { color: c.ink, padding: 12, backgroundColor: c.inset, borderRadius: 8, fontSize: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  column: { flex: 1, fontVariant: ["tabular-nums"] },
  remove: { width: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  minus: { color: c.secondary, fontSize: 22 },
});
