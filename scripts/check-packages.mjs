import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({ options: { published: { type: "boolean" } }, allowPositionals: true });
const [release] = positionals;
if (positionals.length > 1 || (values.published && !release)) {
  throw new Error("Usage: npm run check:packages -- <release-directory> [--published]");
}

const root = fileURLToPath(new URL("../", import.meta.url));
const app = join(root, "apps/pocket-lab");
const scratch = mkdtempSync(join(tmpdir(), "atlas-consumer-"));
const consumer = join(scratch, "mobile");
const env = { ...process.env, CI: "1", EXPO_NO_TELEMETRY: "1" };

function npm(cwd, ...args) {
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], { cwd, env, stdio: "inherit" });
}

try {
  mkdirSync(consumer);
  npm(root, "run", "build");
  const manifest = JSON.parse(readFileSync(join(app, "package.json"), "utf8"));
  const core = "@anksharskarp/sensor-atlas-core";
  const native = "@anksharskarp/sensor-atlas-react-native";
  const packages = [core, native];
  const records = release ? JSON.parse(readFileSync(join(release, "pack.json"), "utf8")) : [];
  if (!release) npm(root, "pack", "-w", core, "-w", native, "--pack-destination", consumer);
  const version = manifest.dependencies[core];
  assert.equal(manifest.dependencies[native], version, "Pocket Lab must pin both SDKs to the same version");
  const tarballs = readdirSync(release || consumer);
  if (values.published) {
    npm(scratch, "pack", "--ignore-scripts", "--prefer-online", "--registry=https://registry.npmjs.org/",
      ...packages.map(name => name + "@" + version));
  }
  for (const name of packages) {
    const file = name.replace(/^@/, "").replace("/", "-") + "-" + version + ".tgz";
    if (!tarballs.includes(file)) throw new Error("Missing tarball for " + name);
    if (release) {
      const entry = records.find(item => item.name === name && item.version === version && item.filename === file);
      const archive = readFileSync(join(release, file));
      const integrity = "sha512-" + createHash("sha512").update(archive).digest("base64");
      assert.equal(entry?.integrity, integrity, "Check pack.json and the archive for " + name);
      if (values.published) {
        assert.ok(archive.equals(readFileSync(join(scratch, file))), file + " differs from the archive on npm");
        console.log(file + " matches npm");
      }
      writeFileSync(join(consumer, file), archive);
    }
    manifest.dependencies[name] = "file:./" + file;
  }
  const nodeConsumer = join(scratch, "probe");
  mkdirSync(nodeConsumer);
  writeFileSync(join(nodeConsumer, "package.json"), JSON.stringify({ private: true, type: "module" }));
  const coreTarball = manifest.dependencies[core].slice("file:./".length);
  npm(nodeConsumer, "install", "--prefer-offline", "--no-audit", "--no-fund", join(consumer, coreTarball));
  for (const file of ["millivolt-probe.ts", "measure-probe.ts"]) {
    cpSync(join(root, "examples", file), join(nodeConsumer, file));
  }
  writeFileSync(join(nodeConsumer, "tsconfig.json"), JSON.stringify({
    compilerOptions: {
      module: "NodeNext", target: "ES2022", strict: true, noEmit: true, allowImportingTsExtensions: true, types: [],
    },
  }));
  execFileSync(process.execPath, [join(root, "node_modules/typescript/bin/tsc")], { cwd: nodeConsumer, stdio: "inherit" });
  const measurement = execFileSync(process.execPath, ["measure-probe.ts"], { cwd: nodeConsumer, encoding: "utf8" });
  assert.equal(measurement.trim(), "2 V·s over 2 s");

  const workspace = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  manifest.devDependencies.typescript = workspace.devDependencies.typescript;
  writeFileSync(join(consumer, "package.json"), JSON.stringify(manifest));
  for (const file of ["index.js", "App.tsx", "app.json", "tsconfig.json", "src", "assets"]) {
    cpSync(join(app, file), join(consumer, file), { recursive: true });
  }
  npm(consumer, "install", "--prefer-offline", "--no-audit", "--no-fund");
  const license = readFileSync(join(root, "LICENSE"), "utf8");
  for (const name of packages) {
    const installed = join(consumer, "node_modules", name);
    const metadata = JSON.parse(readFileSync(join(installed, "package.json"), "utf8"));
    assert.equal(metadata.name, name);
    assert.equal(metadata.author, workspace.author);
    assert.equal(metadata.publishConfig.access, "public");
    assert.equal(metadata.publishConfig.tag, "alpha");
    assert.equal(metadata.version, version, metadata.name + " must match the Pocket Lab pin");
    if (metadata.name === native) {
      assert.equal(metadata.peerDependencies[core], version, "Native must pin the packed core version exactly");
      for (const peer of ["react", "react-native", "react-native-svg", "react-native-safe-area-context"]) {
        assert.ok(metadata.peerDependencies[peer], "Declare the native peer " + peer);
      }
    }
    assert.equal(metadata.license, "BSD-3-Clause");
    assert.equal(readFileSync(join(installed, "LICENSE"), "utf8"), license);
  }
  execFileSync(process.execPath, ["--input-type=module", "--eval", `
    import assert from "node:assert/strict";
    import { bindSocket } from "@anksharskarp/sensor-atlas-core/websocket";
    import schema from "@anksharskarp/sensor-atlas-core/schema/run-v1.json" with { type: "json" };
    import {
      alignTraces, analyzeInterval, createDampedPendulumRun, createInstrument, createPendulumRun, createSignalRun,
      channelCsv, editRun, integrateInterval, measurePeriod, parseChannelCsv, parseRun, serializeRun,
    } from "@anksharskarp/sensor-atlas-core";
    assert.equal(schema.properties.version.const, 1);
    const long = parseRun(serializeRun(createDampedPendulumRun({ length: 0.9 })));
    assert.equal(measurePeriod(long.samples.angle, { segment: 0 }).periodSeconds.toFixed(3), "1.914");
    const source = createSignalRun({ shape: "square", frequency: 2 });
    assert.equal(measurePeriod(source.samples.voltage, { segment: 0 }).periodSeconds.toFixed(3), "0.500");
    const select = frequency => ({
      run: createSignalRun({ shape: "square", frequency }), channel: "voltage", segment: 0, origin: 1 / frequency,
    });
    const pair = alignTraces(select(2), select(1));
    assert.equal(pair.reference[100].t, 0.5);
    assert.equal(pair.trial[200].t, 0.5);
    assert.equal(pair.trial[200].sourceTime, 1);
    const ramp = [0, 1, 2].map(t => ({ t, value: 2 * t + 3, segment: 0 }));
    assert.deepEqual(analyzeInterval(ramp, 0, 0, 2).fit, { slope: 2, intercept: 3, rSquared: 1 });
    const run = parseRun(serializeRun(createPendulumRun()));
    const result = measurePeriod(run.samples.rotation, { segment: 0 });
    assert.equal(result.cycles, 9);
    assert.ok(Math.abs(result.periodSeconds - 1.2) < 1e-6);
    const meter = createInstrument({ channels: { flow: { quantity: "volumeFlow", unit: "L/min", clock: "probe" } } });
    const socket = new EventTarget();
    let rejected = 0;
    const detach = bindSocket(socket, meter, "flow", () => rejected++);
    meter.start("Dispensed volume");
    for (const t of [0, 5, 20]) {
      socket.dispatchEvent(new MessageEvent("message", { data: JSON.stringify({ t, value: 3 }) }));
    }
    socket.dispatchEvent(new MessageEvent("message", { data: "{" }));
    socket.dispatchEvent(new MessageEvent("message", { data: JSON.stringify({ t: 0, value: 1 }) }));
    detach();
    const saved = parseRun(serializeRun(meter.stop()));
    assert.equal(rejected, 1);
    assert.deepEqual(saved.samples.flow.map(s => s.segment), [0, 0, 0, 1]);
    const volume = integrateInterval(saved.samples.flow, 0, 0, 20, { interpolation: "previous" });
    assert.equal(volume.area / 60, 1);
    assert.equal(volume.timeMean, 3);
    const corrected = editRun(saved, "flow", {
      kind: "replace", at: saved.samples.flow[1], sample: { t: 5, value: 1 },
    });
    const reopened = parseRun(serializeRun(corrected));
    assert.equal(integrateInterval(reopened.samples.flow, 0, 0, 20, { interpolation: "previous" }).area / 60, 0.5);
    assert.equal(saved.samples.flow[1].value, 3);
    assert.deepEqual(parseChannelCsv(channelCsv(reopened, "flow")), reopened.samples.flow);
    assert.deepEqual(reopened.samples.flow[3], saved.samples.flow[3]);
  `], { cwd: consumer, stdio: "inherit" });
  npm(consumer, "run", "check");
  npm(consumer, "exec", "--", "expo", "export", "--platform", "ios", "--platform", "android", "--max-workers", "2");
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
