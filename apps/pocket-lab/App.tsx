import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, BackHandler, Image, Linking, Pressable, StatusBar, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { SwingPreview, SwingScreen } from "./src/SwingScreen";
import { instrumentColors as c } from "@anksharskarp/sensor-atlas-react-native";
import { PendulumScreen, SignalScreen } from "./src/PendulumScreen";
import { createGyroscope, GyroscopeScreen } from "./src/GyroscopeScreen";
import { createHub, sources } from "./src/hub";
import { HubScreen } from "./src/HubScreen";
import { TiltScreen } from "./src/TiltScreen";
import { createPowerMeter, PowerScreen } from "./src/PowerScreen";
import { ProbeScreen, type Probe } from "./src/ProbeScreen";
import { SavedRuns } from "./src/SavedRuns";
import { ManualScreen } from "./src/ManualScreen";
import { emptyTable } from "./src/manual";

const screens = {
  home: "Pocket Lab", generator: "Signal generator", swing: "Pendulum motion", hub: "Sensor hub", model: "Pendulum timer", gyro: "Gyroscope", tilt: "Static tilt",
  power: "Power meter", probe: "External probe", manual: "Manual entry", files: "Saved runs",
};
type Screen = keyof typeof screens;
const tools = [
  ["hub", "Acceleration, rotation and magnetic field", "M8 8h8v8H8zM4 4h16v16H4zM9 1v3m6-3v3M9 20v3m6-3v3M1 9h3m-3 6h3m16-6h3m-3 6h3"],
  ["gyro", "Rotation about three axes", "M2 12a10 4 0 1 0 20 0 10 4 0 1 0-20 0M12 2a4 10 0 1 0 0 20 4 10 0 1 0 0-20"],
  ["tilt", "Angle from a reference surface", "M21 19H3L19 5M10 13a9 9 0 0 1 2 6M17 11l4-3"],
  ["power", "Power and energy over time", "M14 2 4 14h7l-1 8 10-13h-7z"],
  ["probe", "Connect a WebSocket sensor", "M4 3v5m6-5v5M2 8h10v2a5 5 0 0 1-10 0zM7 15v2a4 4 0 0 0 8 0v-4a3 3 0 0 1 6 0v6"],
  ["generator", "Sine, triangle and square waves", "M2 12Q7-5 12 12t10 0"],
  ["manual", "Build a table of readings", "M3 4h18v16H3zM3 10h18M3 15h18M10 4v16"],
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

function Catalog({ open }: { open: (screen: Screen) => void }) {
  return <>
    <SwingPreview open={() => open("swing")} />
    <View>
      <Text accessibilityRole="header" style={styles.heading}>Instruments</Text>
      {tools.map(([id, description, path]) =>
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
  const [probe, setProbe] = useState<Probe>();
  const [table, setTable] = useState(emptyTable);
  const [power] = useState(createPowerMeter);
  const [hub] = useState(() => createHub(sources));
  const [gyro] = useState(createGyroscope);
  const [screen, setScreen] = useState<Screen>("home");
  const scroll = useRef<ScrollViewInstance>(null);
  const scrollToTop = useCallback(() => scroll.current?.scrollTo({ y: 0, animated: false }), []);
  const home = screen === "home";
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
          <Text style={styles.brand}>Sensor Atlas</Text>
        </View> : <Pressable accessibilityRole="button" onPress={() => setScreen("home")} style={styles.link}>
          <Icon path="M20 12H4m7-7-7 7 7 7" color={c.ink} size={19} />
          <Text style={styles.nav}>Instruments</Text>
        </Pressable>}
        {screen !== "files" && <Pressable accessibilityRole="button" onPress={() => setScreen("files")} style={styles.link}>
          <Icon path="M3 6q0-2 2-2h5l2 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2z" color={home ? c.light : c.ink} size={19} />
          <Text style={[styles.nav, home && { color: c.light }]}>Saved runs</Text>
        </Pressable>}
      </View>
      <Text accessibilityRole="header" style={[styles.title, home && { color: c.light }]}>{screens[screen]}</Text>
      {home && <Catalog open={setScreen} />}
      {screen === "swing" && <SwingScreen />}
      {screen === "hub" && <HubScreen lab={hub} />}
      {screen === "gyro" && <GyroscopeScreen lab={gyro} />}
      {screen === "tilt" && <TiltScreen />}
      {screen === "power" && <PowerScreen lab={power} />}
      {screen === "probe" && <ProbeScreen probe={probe} setProbe={setProbe} />}
      {screen === "manual" && <ManualScreen table={table} setTable={setTable} />}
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
  nav: { fontSize: 15, fontWeight: "500", color: c.ink },
  title: { fontSize: 36, fontWeight: "600", letterSpacing: -1.4, color: c.ink },
  heading: { fontSize: 19, fontWeight: "600", color: c.light, paddingVertical: 6, letterSpacing: -0.5 },
  entry: { flexDirection: "row", alignItems: "center", paddingVertical: 12, gap: 15,
    borderBottomColor: c.divider, borderBottomWidth: StyleSheet.hairlineWidth },
  copy: { flex: 1, gap: 3 },
  name: { color: c.light, fontSize: 17, fontWeight: "500" },
  detail: { color: c.dim, fontSize: 14, lineHeight: 19 },
  pressed: { opacity: 0.7 },
});
