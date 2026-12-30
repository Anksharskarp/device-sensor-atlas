import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, BackHandler, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { getDocumentAsync } from "expo-document-picker";
import { shareAsync } from "expo-sharing";
import { File } from "expo-file-system";
import { gravityAxes, measureTilt, type Reading, type Run } from "@anksharskarp/sensor-atlas-core";
import Svg, { Polyline } from "react-native-svg";
import { ActionButton, instrumentColors as c, RunComparison, RunInspector } from "@anksharskarp/sensor-atlas-react-native";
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

export function SavedRuns({ onNavigate }: { onNavigate: () => void }) {
  const [entries, setEntries] = useState<RunEntry[]>([]);
  const [archived, setArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"Newest" | "Name">("Newest");
  const [error, setError] = useState("");
  const [opened, setOpened] = useState<{ run: Run; file: File; channel?: string; reading?: Reading }>();
  const [comparison, compare] = useState<"choose" | Run>();
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  useEffect(onNavigate, [onNavigate, opened, comparison]);
  function back() {
    setError("");
    if (comparison) compare(comparison === "choose" ? undefined : "choose");
    else setOpened(undefined);
  }
  useEffect(() => {
    if (!opened) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!pending.current) back();
      return true;
    });
    return () => subscription.remove();
  }, [opened, comparison]);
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
  async function store(run: Run, channel?: string, reading?: Reading) {
    const file = await saveRun(run);
    const entry = describeRun(file, run);
    setQuery("");
    setEntries(previous => [entry, ...previous]);
    setOpened({ run, file, channel, reading });
  }
  function open(file?: File) {
    perform(async () => {
      if (file) {
        const run = await openRun(file);
        const entry = describeRun(file, run);
        setEntries(previous => previous.map(item => item.file === file ? entry : item));
        if (comparison === "choose") compare(run);
        else setOpened({ run, file });
      } else {
        const picked = await getDocumentAsync({ type: "application/json", copyToCacheDirectory: true });
        if (picked.canceled) return;
        const run = await openRun(new File(picked.assets[0].uri));
        await store(run);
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
  if (opened && comparison && comparison !== "choose") return <View style={{ gap: 12 }}>
    <View style={styles.row}>
      <ActionButton label="Change run B" onPress={back} />
      <ActionButton label="Done" onPress={() => compare(undefined)} />
    </View>
    <RunComparison reference={opened.run} trial={comparison} />
  </View>;
  if (opened && !comparison) return <View style={{ gap: 10 }}>
    <View style={styles.row}>
      <ActionButton label="Back to saved runs" disabled={busy} onPress={back} />
      <ActionButton label="Compare" primary disabled={busy} onPress={() => { setFilter(""); setError(""); compare("choose"); }} />
    </View>
    {tilt && <Text style={{ fontSize: 24 }}>Tilt between segments 0 and 1: {tilt.degrees.toFixed(1)}°</Text>}
    <RunInspector analysis={SelectionReport} run={opened.run} initialChannel={opened.channel} initialReading={opened.reading}
      onSaveCopy={archived || busy ? undefined : store} />
    <ActionButton label="Share session JSON" disabled={busy} onPress={() => share()} />
    {Object.keys(opened.run.channels).map(key =>
      <ActionButton key={key} label={"Share " + key + " CSV"} disabled={busy} onPress={() => share(key)} />)}
    <ActionButton label={archived ? "Restore run" : "Archive run"} disabled={busy} onPress={move} />
    {archived && <ActionButton label="Delete permanently" disabled={busy} onPress={remove} />}
    {error ? <Text accessibilityRole="alert">{error}</Text> : null}
  </View>;
  const choices = opened ? entries.filter(entry => entry.file !== opened.file) : entries;
  const results = findRuns(choices, opened ? filter : query, sort);
  return <View style={{ gap: 12 }}>
    {opened ? <>
      <Text style={styles.name}>A · {opened.run.name}</Text>
      <Text accessibilityRole="header" style={styles.detail}>Choose a second recording from {archived ? "Archived" : "Active"}.</Text>
      <ActionButton label="Cancel comparison" disabled={busy} onPress={back} />
    </> : <View style={styles.row}>
      <ActionButton label="Active" selected={!archived} disabled={busy} onPress={() => switchList(false)} />
      <ActionButton label="Archived" selected={archived} disabled={busy} onPress={() => switchList(true)} />
      {!archived && <ActionButton label="Import session JSON" disabled={busy} onPress={() => open()} />}
    </View>}
    <TextInput accessibilityLabel="Search by run, channel, quantity or unit" placeholder="Search runs and sensors"
      autoCapitalize="none" autoCorrect={false} style={styles.input} value={opened ? filter : query} onChangeText={opened ? setFilter : setQuery} />
    <View style={styles.row}>
      <Text>Sort by</Text>
      {(["Newest", "Name"] as const).map(option =>
        <ActionButton key={option} label={option} selected={option === sort} onPress={() => setSort(option)} />)}
    </View>
    {error ? <Text accessibilityRole="alert">{error}</Text> : null}
    {!results.length && !loading && !error && <Text>{choices.length ? "No runs match your search."
      : opened ? "Save a second run in this list to compare the recordings."
      : archived ? "No archived runs." : "Save a completed run to reopen it here."}</Text>}
    {results.map(({ file, name, savedAt, units, samples, preview }) =>
      <Pressable key={file.uri} accessibilityRole="button" disabled={busy} onPress={() => open(file)}
        style={({ pressed }) => [styles.entry, pressed && { opacity: 0.7 }]}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.detail}>{samples === null ? "Couldn’t read this file. Tap to retry."
            : samples + (samples === 1 ? " sample · " : " samples · ") + units}</Text>
          {savedAt !== null && <Text style={styles.detail}>{new Date(savedAt).toLocaleString()}</Text>}
        </View>
        {preview && <Svg accessible={false} width={80} height={32} viewBox="0 0 80 32">
          <Polyline points={preview} stroke={c.ink} strokeWidth={1.5} fill="none" />
        </Svg>}
      </Pressable>)}
    {loading && <Text accessibilityLiveRegion="polite">Reading saved runs…</Text>}
  </View>;
}

const styles = StyleSheet.create({
  input: { color: c.ink, padding: 12, backgroundColor: c.inset, borderRadius: 8, fontSize: 16 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  entry: { flexDirection: "row", alignItems: "center", paddingVertical: 17, gap: 14,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.rule },
  name: { fontSize: 17, fontWeight: "600", letterSpacing: -0.25, color: c.ink },
  detail: { fontSize: 14, color: c.secondary, fontVariant: ["tabular-nums"] },
});
