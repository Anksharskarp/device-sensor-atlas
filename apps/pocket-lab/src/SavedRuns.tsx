import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, BackHandler, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { getDocumentAsync } from "expo-document-picker";
import { shareAsync } from "expo-sharing";
import { File } from "expo-file-system";
import { gravityAxes, measureTilt, type Run } from "@anksharskarp/sensor-atlas-core";
import { ActionButton, instrumentColors as c, RunInspector } from "@anksharskarp/sensor-atlas-react-native";
import { SelectionReport } from "./SelectionReport";
import { savedRuns, openRun, saveRun, exportCsv, moveRun } from "./files";
import { describeRun, findRuns, type RunEntry } from "./library";

export function SaveRun({ run, editName = true }: { run?: Run; editName?: boolean }) {
  const [edit, setEdit] = useState<{ run: Run; name: string; saving?: boolean; saved?: boolean; error?: string }>();
  const pending = useRef<Run | undefined>(undefined);
  if (!run) return null;
  const { name, saving, saved, error } = edit?.run === run ? edit : { name: run.name };
  const disabled = saving || saved || !name.trim();
  async function save() {
    if (!run || disabled || pending.current === run) return;
    pending.current = run;
    const request = { run, name, saving: true };
    setEdit(request);
    try {
      await saveRun({ ...run, name: name.trim() });
      setEdit(current => current === request ? { run, name, saved: true } : current);
    } catch (error) {
      setEdit(current => current === request ? { run, name, error: String(error) } : current);
    } finally {
      if (pending.current === run) pending.current = undefined;
    }
  }
  return <View style={{ gap: 8 }}>
    {editName && <>
      <Text>Run name</Text>
      <TextInput style={styles.input} accessibilityLabel="Run name" value={name} editable={!saving}
        onChangeText={text => setEdit({ run, name: text })} />
    </>}
    <ActionButton primary label={saving ? "Saving…" : saved ? "Saved" : "Save run"} disabled={disabled} onPress={save} />
    {saved && <Text accessibilityLiveRegion="polite">Saved on this device.</Text>}
    {error && <Text accessibilityRole="alert">{error}</Text>}
  </View>;
}

export function SavedRuns() {
  const [entries, setEntries] = useState<RunEntry[]>([]);
  const [archived, setArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"Newest" | "Name">("Newest");
  const [error, setError] = useState("");
  const [opened, setOpened] = useState<{ run: Run; file: File }>();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  useEffect(() => {
    if (!opened) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!pending.current) { setOpened(undefined); setError(""); }
      return true;
    });
    return () => back.remove();
  }, [opened]);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        for (const file of savedRuns(archived)) {
          let run: Run | undefined;
          try { run = await openRun(file); } catch { run = undefined; }
          if (cancelled) return;
          const entry = describeRun(file, run);
          setEntries(previous => [...previous, entry]);
        }
      } catch (error) {
        if (!cancelled) setError(String(error));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [archived]);
  function switchList(next: boolean) {
    if (archived === next) return;
    setLoading(true);
    setError("");
    setEntries([]);
    setArchived(next);
  }
  async function perform(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    Keyboard.dismiss();
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (error) {
      setError(String(error));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  function open(file?: File) {
    perform(async () => {
      if (file) {
        const run = await openRun(file);
        const entry = describeRun(file, run);
        setEntries(previous => previous.map(item => item.file === file ? entry : item));
        setOpened({ run, file });
      } else {
        const picked = await getDocumentAsync({ type: "application/json", copyToCacheDirectory: true });
        if (picked.canceled) return;
        const run = await openRun(new File(picked.assets[0].uri));
        const savedFile = await saveRun(run);
        const entry = describeRun(savedFile, run);
        setQuery("");
        setEntries(previous => [entry, ...previous]);
        setOpened({ run, file: savedFile });
      }
    });
  }
  function move() {
    if (!opened) return;
    perform(async () => {
      await moveRun(opened.file, !archived);
      setEntries(previous => previous.filter(entry => entry.file !== opened.file));
      setOpened(undefined);
    });
  }
  function remove() {
    if (!opened || !archived) return;
    Alert.alert("Delete this run permanently?", opened.run.name + " will be removed from this device. Shared copies will stay where you sent them.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => perform(async () => {
        await opened.file.delete();
        setEntries(previous => previous.filter(entry => entry.file !== opened.file));
        setOpened(undefined);
      }) },
    ]);
  }
  function share(key?: string) {
    if (!opened) return;
    perform(async () => {
      const file = key === undefined ? opened.file : await exportCsv(opened.run, key);
      await shareAsync(file.uri, { mimeType: key === undefined ? "application/json" : "text/csv" });
    });
  }
  const tilt = useMemo(() => {
    if (!opened || !gravityAxes(opened.run)) return null;
    try { return measureTilt(opened.run); } catch { return null; }
  }, [opened]);
  if (opened) return <View style={{ gap: 10 }}>
    <ActionButton label="Back to saved runs" disabled={busy} onPress={() => { setOpened(undefined); setError(""); }} />
    {tilt && <Text style={{ fontSize: 24 }}>Tilt between segments 0 and 1: {tilt.degrees.toFixed(1)}°</Text>}
    <RunInspector analysis={SelectionReport} run={opened.run} />
    <ActionButton label="Share session JSON" disabled={busy} onPress={() => share()} />
    {Object.keys(opened.run.channels).map(key =>
      <ActionButton key={key} label={"Share " + key + " CSV"} disabled={busy} onPress={() => share(key)} />)}
    <ActionButton label={archived ? "Restore run" : "Archive run"} disabled={busy} onPress={move} />
    {archived && <ActionButton label="Delete permanently" disabled={busy} onPress={remove} />}
    {error ? <Text accessibilityRole="alert">{error}</Text> : null}
  </View>;
  const results = findRuns(entries, query, sort);
  return <View style={{ gap: 12 }}>
    <View style={styles.row}>
      <ActionButton label="Active" selected={!archived} disabled={busy} onPress={() => switchList(false)} />
      <ActionButton label="Archived" selected={archived} disabled={busy} onPress={() => switchList(true)} />
    </View>
    {!archived && <ActionButton label="Import session JSON" disabled={busy} onPress={() => open()} />}
    <TextInput accessibilityLabel="Search by run, channel, quantity or unit" placeholder="Search runs and sensors"
      autoCapitalize="none" autoCorrect={false} style={styles.input} value={query} onChangeText={setQuery} />
    <View style={styles.row}>
      <Text>Sort by</Text>
      {(["Newest", "Name"] as const).map(option =>
        <ActionButton key={option} label={option} selected={option === sort} onPress={() => setSort(option)} />)}
    </View>
    {error ? <Text accessibilityRole="alert">{error}</Text> : null}
    {!results.length && !loading && !error && <Text>{entries.length ? "No runs match your search."
      : archived ? "No archived runs." : "Save a completed run to reopen it here."}</Text>}
    {results.map(({ file, name, savedAt, units, samples }) =>
      <Pressable key={file.uri} accessibilityRole="button" disabled={busy} onPress={() => open(file)}
        style={({ pressed }) => [styles.entry, pressed && { opacity: 0.7 }]}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.detail}>{samples === null ? "Couldn’t read this file. Tap to retry."
          : samples + (samples === 1 ? " sample · " : " samples · ") + units}</Text>
        {savedAt !== null && <Text style={styles.detail}>{new Date(savedAt).toLocaleString()}</Text>}
      </Pressable>)}
    {loading && <Text accessibilityLiveRegion="polite">Reading saved runs…</Text>}
  </View>;
}

const styles = StyleSheet.create({
  input: { color: c.ink, padding: 12, backgroundColor: c.inset, borderRadius: 8, fontSize: 16 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  entry: { paddingVertical: 12, gap: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.rule },
  name: { fontSize: 18, fontWeight: "600", color: c.ink },
  detail: { fontSize: 14, color: c.secondary, fontVariant: ["tabular-nums"] },
});
