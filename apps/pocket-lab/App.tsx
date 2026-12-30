import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, BackHandler, Image, Linking, Platform, Pressable, StatusBar, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Playback, SwingScreen, useSwing } from "./src/SwingScreen";
import { ActionButton, instrumentColors as c } from "@anksharskarp/sensor-atlas-react-native";
import { PendulumScreen, SignalScreen } from "./src/PendulumScreen";
import { createGyroscope, GyroscopeScreen } from "./src/GyroscopeScreen";
import { createHub, sources } from "./src/hub";
import { HubScreen } from "./src/HubScreen";
import { TiltScreen } from "./src/TiltScreen";
import { createPowerMeter, PowerScreen } from "./src/PowerScreen";
import { ProbeScreen, type Probe } from "./src/ProbeScreen";
import { SavedRuns } from "./src/SavedRuns";
import { ManualScreen } from "./src/ManualScreen";
import { PhoneTrial } from "./src/PhoneTrial";
import { expo } from "./app.json";
import { emptyTable } from "./src/manual";

const screens = {
  trial: "Phone roll", help: "Help and privacy",
  home: "Pocket Lab", generator: "Signal generator", swing: "Pendulum motion", hub: "Sensor hub", model: "Pendulum timer", gyro: "Gyroscope", tilt: "Static tilt",
  power: "Power meter", probe: "External probe", manual: "Manual entry", files: "Saved runs",
};
type Screen = keyof typeof screens;
const tools = [
  ["hub", "Acceleration, rotation and magnetic field", "M8 8h8v8H8zM4 4h16v16H4zM9 1v3m6-3v3M9 20v3m6-3v3M1 9h3m-3 6h3m16-6h3m-3 6h3"],
  ["trial", "Simulate three sensors in motion", "M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M10 19h4M2 12h7l2-4 2 8 2-4h7"],
  ["gyro", "Rotation about three axes", "M2 12a10 4 0 1 0 20 0 10 4 0 1 0-20 0M12 2a4 10 0 1 0 0 20 4 10 0 1 0 0-20"],
  ["tilt", "Angle from a reference surface", "M21 19H3L19 5M10 13a9 9 0 0 1 2 6M17 11l4-3"],
  ["power", "Power and energy over time", "M14 2 4 14h7l-1 8 10-13h-7z"],
  ["probe", "Connect a WebSocket sensor", "M4 3v5m6-5v5M2 8h10v2a5 5 0 0 1-10 0zM7 15v2a4 4 0 0 0 8 0v-4a3 3 0 0 1 6 0v6"],
  ["generator", "Sine, triangle and square waves", "M2 12Q7-5 12 12t10 0"],
  ["manual", "Enter readings or import CSV", "M3 4h18v16H3zM3 10h18M3 15h18M10 4v16"],
  ["model", "Replay a 1.200 s reference swing", "M12 6a8 8 0 1 0 0 16 8 8 0 1 0 0-16M12 6V2m-3 0h6m-3 12 4-4m2-2 2-2"],
] as const;

function Icon({ path, color = c.light, size = 22 }: { path: string; color?: string; size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
    <Path d={path} fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}

function help(page: "privacy" | "support") {
  const url = "https://anksharskarp.github.io/device-sensor-atlas/docs/" + page + "/";
  Linking.openURL(url).catch(() => Alert.alert("Open this link in your browser", url));
}

function Help({ simulate }: { simulate: () => void }) {
  return <View style={{ gap: 16 }}>
    <Text style={styles.subhead} accessibilityRole="header">Start without a sensor</Text>
    <Text style={styles.body}>Play a phone roll, jump to the turning point and step through the readings. Save the run to compare it with another experiment.</Text>
    <ActionButton primary label="Try simulated phone" onPress={simulate} />
    <Text style={styles.subhead} accessibilityRole="header">Use this phone</Text>
    <Text style={styles.body}>Open Sensor hub and connect the sensors. Allow motion access when asked. If readings are missing, check the phone’s settings and reconnect. Keep the app open during collection.</Text>
    <Text style={styles.subhead} accessibilityRole="header">Your recordings</Text>
    <Text style={styles.body}>Open a saved run, choose a channel and move a cursor to a reading. Tap Edit data to correct a point, keep a range or calibrate that channel. Save copy keeps the original.</Text>
    <Text style={styles.body}>Saved runs stay on this device until you share them. External probes connect to the address you enter. To remove a run, archive it and delete it from Archived.</Text>
    <ActionButton label="Privacy policy" onPress={() => help("privacy")} />
    <ActionButton label="Help and support" onPress={() => help("support")} />
    <Text style={styles.body}>{expo.name} {expo.version} · Build {Platform.OS === "ios" ? expo.ios.buildNumber : expo.android.versionCode}</Text>
  </View>;
}

const groups = {
  All: tools.map(([id]) => id),
  Phone: ["hub", "gyro", "tilt"],
  Probes: ["probe", "power"],
  Models: ["trial", "generator", "model"],
  Manual: ["manual"],
} satisfies Record<string, Screen[]>;

type Group = keyof typeof groups;
function Catalog({ open, swing, group, select }: {
  open: (screen: Screen) => void; swing: ReturnType<typeof useSwing>; group: Group; select: (group: Group) => void;
}) {
  const active: Screen[] = groups[group];
  return <>
    <Playback swing={swing} open={() => open("swing")} />
    <View>
      <Text accessibilityRole="header" style={styles.heading}>Instruments</Text>
      <View style={styles.filters}>
        {(Object.keys(groups) as Group[]).map(label =>
          <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: group === label }}
            style={[styles.filter, group === label && styles.selected]} onPress={() => select(label)}>
            <Text style={[styles.detail, group === label && styles.active]}>{label}</Text>
          </Pressable>)}
      </View>
      {tools.filter(([id]) => active.includes(id)).map(([id, description, path]) =>
        <Pressable key={id} accessibilityRole="button" onPress={() => open(id)}
          style={({ pressed }) => [styles.entry, pressed && styles.pressed]}>
          <Icon path={path} />
          <View style={styles.copy}><Text style={styles.name}>{screens[id]}</Text><Text style={styles.detail}>{description}</Text></View>
          <Icon path="M9 5l7 7-7 7" size={17} color={c.dim} />
        </Pressable>)}
    </View>
    <View style={styles.row}>
      <Pressable accessibilityRole="link" onPress={() => help("privacy")} style={styles.link}><Text style={styles.detail}>Privacy policy</Text></Pressable>
      <Pressable accessibilityRole="link" onPress={() => help("support")} style={styles.link}><Text style={styles.detail}>Help and support</Text></Pressable>
    </View>
  </>;
}

export default function App() {
  const swing = useSwing();
  const [group, select] = useState<Group>("All");
  const [probe, setProbe] = useState<Probe>();
  const [table, setTable] = useState(emptyTable);
  const [power] = useState(createPowerMeter);
  const [hub] = useState(() => createHub(sources));
  const [gyro] = useState(createGyroscope);
  const [screen, setScreen] = useState<Screen>("home");
  const scroll = useRef<ScrollViewInstance>(null);
  const scrollToTop = useCallback(() => scroll.current?.scrollTo({ y: 0, animated: false }), []);
  const home = screen === "home";
  const simulate = () => setScreen("trial");
  useEffect(() => {
    if (home) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      setScreen("home");
      return true;
    });
    return () => back.remove();
  }, [home]);
  return <SafeAreaProvider><SafeAreaView style={[styles.page, home && { backgroundColor: c.graphite }]}>
    <StatusBar barStyle={home ? "light-content" : "dark-content"} />
    <ScrollView ref={scroll} key={screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <View style={styles.row}>
        {home ? <View style={styles.link}>
          <Image source={require("./assets/foreground.png")} style={styles.mark} />
          <Text style={styles.brand}>{expo.name}</Text>
        </View> : <Pressable accessibilityRole="button" onPress={() => setScreen("home")} style={styles.link}>
          <Icon path="M20 12H4m7-7-7 7 7 7" color={c.ink} size={19} />
          <Text style={styles.nav}>Instruments</Text>
        </Pressable>}
        <View style={styles.row}>
          {home && <Pressable accessibilityRole="button" accessibilityLabel="Help and privacy" onPress={() => setScreen("help")}
            style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Icon path="M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.25q-2 1-2 2.75M12 17v.2" size={20} />
          </Pressable>}
          {screen !== "files" && <Pressable accessibilityRole="button" onPress={() => setScreen("files")} style={styles.link}>
            <Icon path="M3 6q0-2 2-2h5l2 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2z" color={home ? c.light : c.ink} size={19} />
            <Text style={[styles.nav, home && { color: c.light }]}>Saved runs</Text>
          </Pressable>}
        </View>
      </View>
      <Text accessibilityRole="header" style={[styles.title, home && styles.coverTitle]}>{screens[screen]}</Text>
      {home && <Catalog open={setScreen} swing={swing} group={group} select={select} />}
      {screen === "help" && <Help simulate={simulate} />}
      {screen === "trial" && <PhoneTrial onNavigate={scrollToTop} />}
      {screen === "swing" && <SwingScreen swing={swing} />}
      {screen === "hub" && <HubScreen lab={hub} simulate={simulate} />}
      {screen === "gyro" && <GyroscopeScreen lab={gyro} simulate={simulate} />}
      {screen === "tilt" && <TiltScreen />}
      {screen === "power" && <PowerScreen lab={power} />}
      {screen === "probe" && <ProbeScreen probe={probe} setProbe={setProbe} />}
      {screen === "manual" && <ManualScreen table={table} setTable={setTable} onNavigate={scrollToTop} />}
      {screen === "files" && <SavedRuns onNavigate={scrollToTop} />}
      {screen === "generator" && <SignalScreen />}
      {screen === "model" && <PendulumScreen />}
    </ScrollView>
  </SafeAreaView></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: c.canvas },
  content: { width: "100%", maxWidth: 700, alignSelf: "center", paddingHorizontal: 20, paddingTop: 6, paddingBottom: 26, gap: 16 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 12 },
  link: { flexDirection: "row", alignItems: "center", minHeight: 44, gap: 7 },
  mark: { width: 50, height: 50, margin: -11 },
  brand: { color: c.light, fontSize: 18, fontWeight: "600", letterSpacing: -0.6 },
  subhead: { fontSize: 21, letterSpacing: -0.6, fontWeight: "600", color: c.ink },
  body: { color: c.secondary, fontSize: 16, lineHeight: 23 },
  nav: { fontSize: 15, fontWeight: "500", color: c.ink },
  title: { fontSize: 36, fontWeight: "600", letterSpacing: -1.4, color: c.ink },
  coverTitle: { color: c.light, fontSize: 48, fontWeight: "500", letterSpacing: -2.1 },
  heading: { fontSize: 21, fontWeight: "500", color: c.light, paddingTop: 4, letterSpacing: -0.6 },
  filters: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: 8, borderBottomColor: c.divider, borderBottomWidth: 1 },
  filter: { minHeight: 46, justifyContent: "center", borderBottomWidth: 2, borderBottomColor: "transparent" },
  selected: { borderBottomColor: c.amber },
  active: { color: c.light, fontWeight: "600" },
  entry: { flexDirection: "row", alignItems: "center", paddingVertical: 12, gap: 15,
    borderBottomColor: c.divider, borderBottomWidth: StyleSheet.hairlineWidth },
  copy: { flex: 1, gap: 3 },
  name: { color: c.light, fontSize: 17, fontWeight: "500" },
  detail: { color: c.dim, fontSize: 14, lineHeight: 19 },
  pressed: { opacity: 0.7 },
});
