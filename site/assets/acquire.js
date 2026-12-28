import { bluetoothProbe, serialProbe } from './ports.js';

export const historySize = 4096;
const eventClock = { clock: 'devicemotion', timestampKind: 'receipt' };
export const motionChannels = {};
for (const axis of ['x', 'y', 'z']) {
  motionChannels['acceleration.' + axis] = { ...eventClock, axis, unit: 'm/s²', quantity: 'acceleration' };
}
for (const axis of ['alpha', 'beta', 'gamma']) {
  motionChannels['rotation.' + axis] = { ...eventClock, axis, unit: '°/s', quantity: 'angularVelocity' };
}

export function manualReadings(text) {
  const rows = text.replace(/[\r\n]+$/, '').split(/\r?\n/);
  const segmented = rows[0] === 'segment,time_s,value';
  if (segmented || rows[0] === 'time_s,value') rows.shift();
  if (!rows[0]) throw new Error('Enter at least one reading.');
  const samples = [];
  for (const [index, row] of rows.entries()) {
    const cells = row.split(/[,\t]/).map(cell => cell.trim());
    if (cells.length !== (segmented ? 3 : 2) || cells.some(v => !/^[\d+e.-]+$/i.test(v) || !Number.isFinite(Number(v)))) {
      throw new Error('Check the numbers in reading ' + (index + 1) + '.');
    }
    const segment = segmented ? Number(cells.shift()) : 0;
    const [t, value] = cells.map(Number);
    const last = samples.at(-1);
    if (!Number.isSafeInteger(segment) || segment < 0 || (last && segment < last.segment)) {
      throw new Error('Use nonnegative segment numbers in order.');
    }
    if (last?.segment === segment && t <= last.t) {
      throw new Error('Time must increase within a segment. Check reading ' + (index + 1) + '.');
    }
    samples.push({ segment, t, value });
  }
  return samples;
}

function populated(run) {
  if (!run) return null;
  const keys = Object.keys(run.channels).filter(key => run.samples[key].length);
  if (!keys.length) return null;
  const keep = map => Object.fromEntries(keys.map(key => [key, map[key]]));
  return { ...run, channels: keep(run.channels), samples: keep(run.samples) };
}

export function captureStream(lab, { name, trigger, durationSeconds, motion, socket, port, bindSocket, onUpdate, onFinish }) {
  const keys = Object.keys(lab.channels);
  // Write the trigger channel first so the rest of its motion event is recorded.
  if (trigger) {
    keys.splice(keys.indexOf(trigger.channel), 1);
    keys.unshift(trigger.channel);
  }
  const first = keys[0];
  const present = new Set();
  let detach;
  let invalid = 0;
  let closed = false;
  let revision = lab.revision;

  function start() {
    if (trigger) lab.arm({ ...trigger, name, durationSeconds });
    else lab.start(name, durationSeconds);
  }
  function readMotion(event) {
    const t = Number.isFinite(event.timeStamp) ? event.timeStamp / 1000 : NaN;
    for (const key of keys) {
      const { quantity, axis } = lab.channels[key];
      const frame = quantity === 'acceleration' ? event.accelerationIncludingGravity : event.rotationRate;
      const value = frame?.[axis];
      if (!Number.isFinite(value) || !Number.isFinite(t)) {
        if (present.delete(key)) lab.gap(key);
        continue;
      }
      lab.write(key, { t, value });
      present.add(key);
    }
    if (present.size && (!trigger || present.has(first))) clearTimeout(waiting);
  }
  function report(message) {
    const rejected = keys.reduce((sum, key) => sum + lab.diagnostics(key).outOfOrder, 0);
    if (invalid) message += ' · ' + invalid + ' invalid frame' + (invalid === 1 ? '' : 's');
    if (rejected) message += ' · ' + rejected + ' out of order';
    return message;
  }
  const disconnect = () => finish('Probe disconnected');
  const failed = () => finish('Check the probe address and connection');
  function finish(reason = 'Stopped') {
    if (closed) return;
    closed = true;
    clearInterval(refresh);
    clearTimeout(waiting);
    if (port) {
      port.close().catch(() => { /* A disconnected device can reject the pending read. */ });
    } else if (socket) {
      socket.removeEventListener('open', start);
      socket.removeEventListener('close', disconnect);
      socket.removeEventListener('error', failed);
      detach();
      socket.close();
    } else {
      motion.removeEventListener('devicemotion', readMotion);
    }
    const run = populated(lab.collecting ? lab.stop() : lab.lastRun);
    if (lab.endedBy === 'limit') reason = 'Sample limit reached';
    if (lab.endedBy === 'timer') reason = 'Duration reached';
    if (!run) reason += lab.armed ? ' · No crossing' : ' · No readings';
    const status = report(reason);
    lab.dispose();
    onFinish(run, status);
  }
  const refresh = setInterval(() => {
    if (lab.lastRun) return finish();
    if (revision === lab.revision) return;
    revision = lab.revision;
    const samples = Object.fromEntries(keys.map(key => [key, lab.readings(key)]));
    const run = populated({ version: 1, name, channels: lab.channels, samples });
    if (!run) return;
    const status = lab.armed ? 'Armed · ' + first + ' ' + trigger.edge + ' through '
      + trigger.level + ' ' + lab.channels[first].unit : 'Recording';
    onUpdate(run, report(status));
  }, 100);
  let waiting;
  if (port) {
    start();
    let previous;
    port.start(sample => {
      if (closed) return;
      if (sample.t < previous) lab.gap(first);
      lab.write(first, sample);
      previous = sample.t;
    }, () => {
      if (closed) return;
      invalid++;
      previous = undefined;
      lab.gap(first);
    }, finish);
  } else if (socket) {
    detach = bindSocket(socket, lab, first, () => { invalid++; lab.gap(first); });
    socket.addEventListener('open', start);
    socket.addEventListener('close', disconnect);
    socket.addEventListener('error', failed);
  } else {
    start();
    motion.addEventListener('devicemotion', readMotion);
    waiting = setTimeout(() => finish('No motion data for ' + (trigger ? first : 'this device') + '. Check motion access'), 5000);
  }
  return finish;
}

export function signalSource(replay) {
  let timer;
  return {
    start(sample, invalid, finish) {
      const origin = performance.now();
      timer = setInterval(() => {
        for (const reading of replay.takeUntil((performance.now() - origin) / 1000)) sample(reading);
        if (replay.done) finish('Simulation complete');
      }, 20);
    },
    async close() { clearInterval(timer); },
  };
}

export function connectCapture(dialog, { createInstrument, createSignalRun, createReplay, bindSocket, onStart, onUpdate, onFinish }) {
  const form = dialog.querySelector('form');
  const fields = form.elements;
  const error = form.querySelector('[role="alert"]');
  const submit = form.querySelector('[type="submit"]');
  let finish;
  let request = 0;

  function configure() {
    const source = fields.source.value;
    const live = source !== 'manual';
    const trigger = live && !!fields.edge.value;
    const uart = source === 'serial' || source === 'bluetooth';
    const show = { [source]: true, live, uart, hardware: uart || source === 'probe', scalar: source !== 'motion' && source !== 'generator', trigger, axis: trigger && source === 'motion' };
    for (const block of form.querySelectorAll('[data-show]')) {
      block.hidden = !show[block.dataset.show];
      for (const field of block.querySelectorAll('input, select, textarea')) field.disabled = block.hidden;
    }
    const unit = source === 'generator' ? 'V' : source === 'motion' ? motionChannels[fields.axis.value].unit : fields.unit.value.trim();
    form.querySelector('[data-level]').textContent = unit ? 'Level (' + unit + ')' : 'Level';
    fields.runName.placeholder = fields.source.selectedOptions[0].textContent;
    submit.textContent = !live ? 'Open readings' : trigger ? 'Arm trigger' : 'Start recording';
    error.textContent = '';
  }
  form.oninput = () => {
    request++;
    submit.disabled = false;
    configure();
  };
  form.querySelector('[type="button"]').onclick = () => dialog.close();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    request++;
    submit.disabled = false;
    finish?.('Stopped when the tab was hidden');
  });
  form.onsubmit = async event => {
    event.preventDefault();
    if (finish || submit.disabled) return;
    const ticket = ++request;
    const source = fields.source.value;
    let name = fields.runName.value.trim() || fields.runName.placeholder;
    const quantity = source === 'generator' ? 'voltage' : fields.quantity.value.trim();
    const clock = source === 'manual' ? 'manual' : fields.clock.value.trim();
    let channels = source === 'motion' ? motionChannels : { [quantity]: { quantity, clock, unit: fields.unit.value.trim() } };
    const durationSeconds = fields.duration.value ? fields.duration.valueAsNumber : undefined;
    const trigger = fields.edge.value ? {
      channel: source === 'motion' ? fields.axis.value : quantity, edge: fields.edge.value,
      level: fields.level.valueAsNumber, preSamples: fields.history.valueAsNumber,
    } : undefined;

    let socket, port;
    let manual;
    error.textContent = '';
    try {
      if (source === 'generator') {
        const model = createSignalRun({ shape: fields.shape.value, frequency: fields.frequency.valueAsNumber,
          amplitude: fields.amplitude.valueAsNumber, offset: fields.offset.valueAsNumber });
        name = fields.runName.value.trim() || model.name;
        channels = model.channels;
        port = signalSource(createReplay(model.samples.voltage, 0));
      } else if (source === 'manual') {
        manual = { version: 1, name, channels, samples: { [quantity]: manualReadings(fields.readings.value) } };
      } else if (source === 'serial' || source === 'bluetooth') {
        submit.disabled = true;
        port = source === 'serial' ? await serialProbe(navigator.serial, Number(fields.baud.value))
          : await bluetoothProbe(navigator.bluetooth);
      } else if (source === 'probe') {
        if (!/^wss?:\/\//i.test(fields.address.value)) throw new Error('Use a ws:// or wss:// address.');
        try {
          socket = new WebSocket(fields.address.value);
        } catch {
          throw new Error('Check the address. Secure pages may require wss://.');
        }
      } else {
        if (!window.DeviceMotionEvent) throw new Error('Open this page over HTTPS on a device with motion sensors.');
        if (DeviceMotionEvent.requestPermission) {
          submit.disabled = true;
          const permission = await DeviceMotionEvent.requestPermission();
          if (permission !== 'granted') throw new Error('Allow motion access in your browser settings and try again.');
        }
      }
    } catch (cause) {
      if (request === ticket) error.textContent = cause.message;
      return;
    } finally {
      if (request === ticket) submit.disabled = false;
    }
    if (request !== ticket || !dialog.open) {
      await port?.close().catch(() => {});
      socket?.close();
      return;
    }
    dialog.close();
    onStart(manual ? undefined : trigger?.channel);
    if (manual) return onFinish(manual, 'Manual entry');
    const lab = createInstrument({ channels, historySize });
    finish = captureStream(lab, {
      name, durationSeconds, trigger, motion: window, socket, port, bindSocket, onUpdate,
      onFinish(run, status) {
        finish = undefined;
        onFinish(run, status, source === 'generator' ? 'Simulation' : 'Recording');
      },
    });
  };
  return {
    open(source, params) {
      if (finish) return;
      if (source) fields.source.value = source;
      if (source === 'generator' && params) {
        const shape = params.get('shape');
        const hz = Number(params.get('frequency'));
        if (Array.from(fields.shape.options).some(option => option.value === shape)) fields.shape.value = shape;
        if (hz >= Number(fields.frequency.min) && hz <= Number(fields.frequency.max)) fields.frequency.value = hz;
      }
      request++;
      submit.disabled = false;
      configure();
      dialog.showModal();
    },
    stop() { finish?.(); },
  };
}
