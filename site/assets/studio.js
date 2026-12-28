import {
  channelCsv, createInstrument, createPendulumRun, createSignalRun, createReplay, parseRun, serializeRun,
  createDampedPendulumRun as swing, pendulumDefaults as defaults,
} from './core/index.js';
import { bindSocket } from './core/websocket.js';
import { connectCapture } from './acquire.js';
import { nearestIndex } from './experiment.js';
import { drawScope, format } from './scope.js';
import { drawRig } from './rig.js';
import { report } from './reports.js';
import { connectNotebook } from './notebook.js';
import { connectComparison } from './trial.js';
import { sensors } from './sensors.js';
import { exact } from './channels.js';

const get = id => document.getElementById(id);
const all = selector => [...document.querySelectorAll(selector)];
const elapsedTime = t => (t > 0 && t < .01 ? format(t, 4) : t.toFixed(2)) + ' s';
const status = text => { get('status').textContent = text; };
const cursors = ['a', 'b'];
const settings = Object.keys(defaults);
const views = all('[data-view]');
const plot = get('plot');
const seek = get('seek');
let entry, trace, lines, guides, scale, zoom, trial, playback, savedBeforeCapture;
let view = 'graph', page = 0, dirty = false, loading = 0;
const live = () => !!savedBeforeCapture;
const discard = () => !live() && (!dirty || confirm('Discard unsaved readings or notes and change experiments?'));
function changed(value = true) {
  loading++;
  get('title').textContent = entry.run.name || 'Untitled run';
  if (value && !dirty) status('Unsaved changes');
  dirty = value;
  draw();
}
const notebook = connectNotebook({ current: () => entry, open, changed, discard, status });
const comparison = connectComparison(() => entry, next => {
  trial = next;
  zoom = null;
  get('fit').disabled = true;
  resetLines();
  if (view === 'graph' || view === 'compare') display('graph');
}, status);

function open(next) {
  loading++;
  stop();
  entry = { notes: '', markers: [], ...next };
  dirty = false;
  status('');
  get('title').textContent = entry.run.name || 'Untitled run';
  get('rig').hidden = !entry.settings;
  if (entry.settings) {
    for (const key of settings) {
      const input = get(key);
      input.value = entry.settings[key];
      const value = key === 'degrees' ? input.value + '°' :
        input.valueAsNumber.toFixed(2) + (key === 'length' ? ' m' : ' s⁻¹');
      input.previousElementSibling.value = value;
      input.setAttribute('aria-valuetext', value);
    }
  }
  const keys = Object.keys(entry.run.samples).filter(k => entry.run.samples[k].length);
  get('channel').replaceChildren(...keys.map(key => new Option(label(key), key)));
  get('channel').value = keys.includes(entry.key) ? entry.key : keys[0];
  get('report').value = entry.report || 'Summary';
  selectChannel(entry);
  if (view !== 'graph') display('graph');
  comparison.restore(entry);
}

function label(key) {
  if (entry.settings) return key === 'angle' ? 'Angle' : 'Angular velocity';
  return key + ' (' + entry.run.channels[key].unit + ')';
}

function selectChannel(saved = {}) {
  entry.key = get('channel').value;
  const parts = [...new Set(entry.run.samples[entry.key].map(s => s.segment))];
  get('segment').replaceChildren(...parts.map(n => new Option('Segment ' + n, n)));
  get('segment').hidden = parts.length === 1;
  get('segment').value = parts.includes(saved.segment) ? saved.segment : live() ? parts.at(-1) : parts[0];
  selectSegment(saved);
}

function selectSegment(saved = {}) {
  stop();
  trial = zoom = null;
  if (saved !== entry) delete entry.comparison;
  page = 0;
  const { run, key, source } = entry;
  entry.segment = Number(get('segment').value);
  trace = run.samples[key].filter(s => s.segment === entry.segment);
  const last = trace.length - 1, duration = trace[last].t - trace[0].t;
  const channel = run.channels[key];
  const meta = [source, channel.timestampKind === 'receipt' ? 'Event time' : null,
    duration ? format(last / duration, 4) + ' Hz' : null, trace.length.toLocaleString() + (last ? ' samples' : ' sample'),
    format(duration) + ' s', run.trigger && 'Trigger at ' + run.trigger.t + ' s'];
  get('metadata').textContent = meta.filter(Boolean).join('   /   ');
  entry.a = saved.a ?? 0;
  entry.b = saved.b ?? last;
  for (const input of [seek, get('cursor-A'), get('cursor-B')]) {
    input.max = last;
    input.disabled = !last || live();
  }
  seek.value = live() ? last : 0;
  get('play').disabled = get('rewind').disabled = !last || live();
  get('end-time').textContent = elapsedTime(duration);
  let min = trace[0].value, max = min;
  for (const s of trace) { min = Math.min(min, s.value); max = Math.max(max, s.value); }
  get('threshold').value = Number.isNaN(saved.threshold) ? '' : saved.threshold ?? min / 2 + max / 2;
  get('polarity').value = saved.polarity || 'High';
  sensors(entry, trace, live(), selectSensor);
  resetLines();
  measure();
  if (view === 'table') fillTable();
  if (view === 'compare') comparison.refresh();
}

function selectSensor(key) {
  if (entry.key === key) return;
  get('channel').value = key;
  if (live()) savedBeforeCapture.key = key;
  selectChannel(live() ? {} : { segment: entry.segment });
}

get('second').onchange = () => {
  delete entry.comparison;
  entry.second = get('second').value;
  trial = null;
  resetLines();
  draw();
};

function resetLines() {
  const { key, segment, run } = entry;
  lines = [{ key, samples: trace, segment, color: '#ffb54e' }];
  if (trial) lines.push({ ...trial, color: '#75c6f9' });
  else if (entry.settings || entry.second) {
    const other = entry.second || (key === 'angle' ? 'rotation' : 'angle');
    lines.push({ key: other, samples: run.samples[other], segment, color: '#75c6f9' });
  }
  get('second').disabled = !!trial;
  get('legend').replaceChildren(...lines.map(line => {
    const button = document.createElement('button');
    button.style.setProperty('--signal', line.color);
    const title = document.createElement('span');
    title.textContent = line.overlay ? line.name : label(line.key);
    line.meter = document.createElement('strong');
    button.append(title, line.meter);
    if (line.overlay) {
      button.title = 'Remove overlay';
      button.onclick = () => get('remove-overlay').click();
    } else {
      button.title = (line.key === key ? 'Analyzing ' : 'Analyze ') + label(line.key);
      button.setAttribute('aria-pressed', line.key === key);
      button.onclick = () => {
        if (key === line.key) return;
        if (!entry.settings) return selectSensor(line.key);
        get('channel').value = line.key;
        selectChannel({ a: entry.a, b: entry.b });
      };
    }
    return button;
  }));
}

function measure() {
  const { a, b, key, run } = entry;
  const channel = run.channels[key];
  entry.report = get('report').value;
  entry.threshold = get('threshold').valueAsNumber;
  entry.polarity = get('polarity').value;
  get('gate-settings').hidden = entry.report !== 'Timing gate';
  get('zoom').disabled = a === b || live();
  get('fit').disabled = !zoom;
  const selected = trace.slice(Math.min(a, b), Math.max(a, b) + 1);
  const result = report(entry.report, selected, channel, trace[a], trace[b], entry.threshold, entry.polarity.toLowerCase());
  guides = result.guides;
  const magnitude = Math.max(Math.abs(trace[a].value), Math.abs(trace[b].value));
  const delta = Math.abs(trace[a].value - trace[b].value);
  const precision = delta ? Math.min(16, Math.max(5, 2 + Math.ceil(Math.log10(magnitude / delta)))) : 5;
  get('results').replaceChildren(...result.rows.map(([title, value, unit], i) => {
    const item = document.createElement('div');
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    const suffix = document.createElement('small');
    dt.textContent = title;
    suffix.textContent = unit ? ' ' + unit : '';
    let text = format(value, precision);
    if (i < 3) {
      const fixed = value.toFixed(3);
      text = Math.abs(value - Number(fixed)) < 1e-12 ? fixed : i < 2 ? String(value) : format(value, 5);
    }
    if (text.length > 9) dd.className = 'precise';
    dd.append(text, suffix);
    item.append(dt, dd);
    if (i < 2) {
      const reading = document.createElement('span');
      reading.textContent = format(trace[entry[cursors[i]]].value, precision) + ' ' + channel.unit;
      item.append(reading);
    }
    return item;
  }));
  get('method').textContent = result.note;
  if (view === 'notes') notebook.refresh();
  draw();
}

function draw() {
  if (view !== 'graph' || !trace) return;
  const [lo, hi] = zoom ?? [0, trace.length - 1];
  const marks = entry.markers.filter(m => m.channel === entry.key && m.segment === entry.segment);
  if (entry.run.trigger?.channel === entry.key && entry.run.trigger.segment === entry.segment) marks.push(entry.run.trigger);
  scale = drawScope(plot.querySelector('canvas'), lines, trace[lo].t, trace[hi].t, guides, marks);
  if (!scale) return;
  for (const key of cursors) {
    const handle = get('handle-' + key.toUpperCase());
    const input = handle.querySelector('input');
    const sample = trace[entry[key]];
    handle.hidden = live() || (key === 'b' && trace.length === 1);
    handle.style.left = scale.x(sample.t) + 'px';
    handle.style.setProperty('--dot', scale.y(sample.value) + 'px');
    input.min = lo;
    input.max = hi;
    input.value = entry[key];
    input.setAttribute('aria-valuetext', sample.t + ' seconds, ' + sample.value + ' ' + entry.run.channels[entry.key].unit);
    handle.title = input.getAttribute('aria-valuetext');
  }
  plot.classList.toggle('overlap', Math.abs(scale.x(trace[entry.a].t) - scale.x(trace[entry.b].t)) < 24);
  position();
}

function position() {
  const i = seek.valueAsNumber;
  const sample = trace[i], elapsed = sample.t - trace[0].t;
  get('time').textContent = elapsedTime(elapsed);
  seek.setAttribute('aria-valuetext', format(elapsed, 7) + ' seconds');
  const head = get('playhead');
  head.hidden = !i || live() || (zoom && (i < zoom[0] || i > zoom[1]));
  if (scale) head.style.left = scale.x(sample.t) + 'px';
  if (entry.settings) drawRig(get('bob'), entry.run.samples.angle[i].value, entry.settings);
  for (const line of lines) {
    const value = line.overlay ? null : exact(line.samples, sample);
    line.meter.textContent = line.overlay ? '×' : format(value, 7) + ' ' + entry.run.channels[line.key].unit;
  }
}

function stop() {
  cancelAnimationFrame(playback);
  playback = null;
  get('play').setAttribute('aria-label', 'Play');
  get('play').firstElementChild.hidden = false;
  get('play').lastElementChild.hidden = true;
}
get('play').onclick = () => {
  if (playback) return stop();
  if (seek.valueAsNumber === trace.length - 1) seek.value = 0;
  let last = performance.now(), t = trace[seek.valueAsNumber].t;
  get('play').setAttribute('aria-label', 'Pause');
  get('play').firstElementChild.hidden = true;
  get('play').lastElementChild.hidden = false;
  function advance(now) {
    t += (now - last) / 1000 * Number(get('speed').value);
    last = now;
    seek.value = nearestIndex(trace, t);
    position();
    if (t >= trace.at(-1).t) stop();
    else playback = requestAnimationFrame(advance);
  }
  playback = requestAnimationFrame(advance);
};
seek.oninput = () => { stop(); position(); };
get('rewind').onclick = () => { seek.value = 0; seek.oninput(); };
document.addEventListener('visibilitychange', stop);
new ResizeObserver(draw).observe(plot);
for (const key of cursors) {
  const input = get('cursor-' + key.toUpperCase());
  input.oninput = () => { entry[key] = input.valueAsNumber; measure(); };
}
let dragging;
function drag(event) {
  if (!dragging) return;
  const [lo, hi] = zoom ?? [0, trace.length - 1];
  const time = scale.time(event.clientX - plot.getBoundingClientRect().left);
  entry[dragging] = Math.min(hi, Math.max(lo, nearestIndex(trace, time)));
  measure();
}
plot.onpointerdown = event => {
  if (live() || !event.isPrimary || event.button !== 0) return;
  const x = event.clientX - plot.getBoundingClientRect().left;
  const distance = key => Math.abs(scale.x(trace[entry[key]].t) - x);
  dragging = event.target.closest('.handle')?.id.slice(-1).toLowerCase() || (distance('a') <= distance('b') ? 'a' : 'b');
  plot.setPointerCapture(event.pointerId);
  get('cursor-' + dragging.toUpperCase()).focus({ preventScroll: true });
  drag(event);
};
plot.onpointermove = drag;
plot.onlostpointercapture = () => { dragging = null; };
get('zoom').onclick = () => { zoom = [Math.min(entry.a, entry.b), Math.max(entry.a, entry.b)]; measure(); };
get('fit').onclick = () => { zoom = null; measure(); };
get('full').onclick = () => { entry.a = 0; entry.b = trace.length - 1; zoom = null; measure(); };
get('expand').onclick = () => {
  const expanded = document.body.classList.toggle('expanded');
  get('expand').setAttribute('aria-pressed', expanded);
  draw();
};
get('channel').onchange = () => selectSensor(get('channel').value);
get('segment').onchange = () => selectSegment();
for (const id of ['report', 'threshold', 'polarity']) get(id).oninput = measure;

function fillTable() {
  const { run, key } = entry;
  const channel = run.channels[key];
  const keys = Object.keys(run.channels).filter(k => {
    const other = run.channels[k];
    return other.clock === channel.clock && (other.timestampKind ?? 'source') === (channel.timestampKind ?? 'source');
  });
  const head = get('table').querySelector('thead'), body = get('table').querySelector('tbody');
  head.replaceChildren();
  const row = head.insertRow();
  for (const title of ['Source time (s)', ...keys.map(k => k + ' (' + run.channels[k].unit + ')')]) {
    const cell = document.createElement('th');
    cell.textContent = title;
    row.append(cell);
  }
  body.replaceChildren();
  const first = page * 50, end = Math.min(trace.length, first + 50);
  for (const s of trace.slice(first, end)) {
    const row = body.insertRow();
    row.insertCell().textContent = s.t;
    for (const k of keys) row.insertCell().textContent = exact(run.samples[k], s) ?? '—';
  }
  get('range').textContent = (first + 1) + '–' + end + ' of ' + trace.length;
  get('prev').disabled = !page;
  get('next').disabled = end === trace.length;
  head.closest('.scroll').scrollTop = 0;
}
get('next').onclick = () => { page++; fillTable(); };
get('prev').onclick = () => { page--; fillTable(); };

function display(id) {
  stop();
  view = id;
  for (const button of views) {
    const selected = id === button.dataset.view;
    button.setAttribute('aria-pressed', selected);
    get(button.dataset.view).hidden = !selected;
  }
  get('plot-tools').hidden = id !== 'graph';
  if (id === 'graph') draw();
  if (id === 'table') fillTable();
  if (id === 'notes') notebook.refresh();
  if (id === 'compare') comparison.refresh();
}
for (const button of views) button.onclick = () => display(button.dataset.view);

function showSwing(values) {
  open({ run: swing(values), settings: values, source: 'Simulation', a: 50, b: 500 });
}

function adjust(values) {
  if (!discard()) {
    for (const key of settings) get(key).value = entry.settings[key];
    return;
  }
  open({ run: swing(values), settings: values, source: 'Simulation', group: entry.group, key: entry.key,
    a: entry.a, b: entry.b, report: entry.report });
}
for (const key of settings) get(key).oninput = () => adjust(Object.fromEntries(settings.map(k => [k, get(k).valueAsNumber])));
get('reset-rig').onclick = () => adjust(defaults);
get('toggle-settings').onclick = event => {
  const toggle = event.currentTarget;
  toggle.setAttribute('aria-expanded', toggle.getAttribute('aria-expanded') === 'false');
};

const capture = connectCapture(get('capture-dialog'), {
  createInstrument, createSignalRun, createReplay, bindSocket,
  onStart(key) {
    savedBeforeCapture = { entry, dirty, key };
    loading++;
    stop();
    setLive(true);
    status('Waiting for readings');
  },
  onUpdate(run, message) {
    open({ run, key: savedBeforeCapture.key, source: 'Live preview' });
    status(message);
  },
  onFinish(run, message, source = 'Manual entry') {
    const before = savedBeforeCapture;
    savedBeforeCapture = null;
    setLive(false);
    open(run ? { run, key: run.trigger?.channel ?? before.key, segment: run.trigger?.segment, source } : before.entry);
    dirty = run ? true : before.dirty;
    status(message);
  },
});

function setLive(active) {
  get('new').hidden = active;
  get('stop').hidden = !active;
  for (const id of ['choose', 'import', 'export', 'save']) get(id).disabled = active;
  for (const element of all('#rig, #monitor, .analysis')) element.inert = active;
  if (active) {
    document.body.classList.remove('expanded');
    get('expand').setAttribute('aria-pressed', 'false');
  }
  document.body.classList.toggle('live', active);
}
get('stop').onclick = capture.stop;
get('collect').onclick = () => {
  if (!discard()) return;
  get('models').close();
  capture.open();
};
get('new').onclick = get('choose').onclick = () => { stop(); get('models').showModal(); };
for (const button of all('[data-model]')) button.onclick = async () => {
  if (!discard()) return;
  const model = button.dataset.model;
  get('models').close();
  if (model === 'generator') return capture.open('generator');
  if (model === 'swing') return showSwing(defaults);
  const ticket = ++loading;
  try {
    let run;
    if (model === 'timer') run = createPendulumRun();
    else {
      const response = await fetch('../workbench/inspect/' + model + '.json');
      if (!response.ok) throw new Error();
      run = parseRun(await response.text());
    }
    if (ticket === loading) open({ run, source: 'Simulation', report: model === 'gate' ? 'Timing gate' : model === 'power' ? 'Integral' : 'Summary' });
  } catch {
    if (ticket === loading) status('Could not load this model. Check the connection and try again.');
  }
};

get('import').onclick = () => get('file').click();
get('file').onchange = async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const ticket = ++loading;
  let run;
  try {
    run = parseRun(await file.text());
    if (!Object.values(run.samples).some(points => points.length)) throw new Error('There are no samples to plot.');
  } catch (error) {
    if (ticket === loading) status('Could not open this session. ' + (error instanceof SyntaxError ? 'Choose a Sensor Atlas JSON file.' : error.message));
    return;
  }
  if (ticket === loading && discard()) open({ run, source: 'Imported session' });
};
get('export').onclick = () => { stop(); get('downloads').showModal(); };
get('print').onclick = () => {
  get('downloads').close();
  display('graph');
  window.print();
};
window.addEventListener('beforeprint', () => {
  const { run, key, segment, notes, markers, group } = entry;
  const setup = entry.settings && [get('length'), get('degrees'), get('damping')]
    .map(input => input.labels[0].firstChild.textContent + ' ' + input.getAttribute('aria-valuetext')).join(' · ');
  const pair = entry.comparison;
  const alignment = trial && 'Overlay of ' + trial.name + ' · ' + pair.key + ' · segment ' + pair.segment
    + ' at ' + pair.origin + ' s aligned to ' + pair.reference + ' s';
  const info = [group, setup, alignment, key + ' · ' + run.channels[key].unit + ' · ' + run.channels[key].clock + ' · segment ' + segment,
    entry.report, notes, ...markers.map(m => [m.label, m.channel, 'segment ' + m.segment, m.t + ' s'].join(' · '))];
  get('print-notes').textContent = info.filter(Boolean).join('\n');
  draw();
  if (view === 'graph' && scale) {
    const ctx = plot.querySelector('canvas').getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = '#eee';
    for (const key of cursors) {
      const px = scale.x(trace[entry[key]].t);
      ctx.fillText(key.toUpperCase(), px, 16);
      ctx.beginPath();
      ctx.moveTo(px, 23);
      ctx.lineTo(px, plot.clientHeight - 42);
      ctx.stroke();
    }
  }
});
window.addEventListener('afterprint', draw);
for (const type of ['csv','json']) get(type + '-export').onclick = () => {
  const { run, key } = entry;
  const csv = type === 'csv';
  const blob = new Blob([csv ? channelCsv(run, key) : serializeRun(run)], { type: csv ? 'text/csv' : 'application/json' });
  const link = document.createElement('a');
  link.download = (run.name || 'Recording') + (csv ? '-' + key : '') + '.' + type;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  get('downloads').close();
};
for (const dialog of all('dialog')) {
  const close = get('close-' + dialog.id);
  if (close) close.onclick = () => dialog.close();
}
get('save').onclick = () => { stop(); notebook.save(); };
const libraryLink = document.querySelector('nav a[href$="#library"]');
libraryLink.onclick = event => {
  event.preventDefault();
  if (live()) return status('Stop recording before opening the run library.');
  stop();
  notebook.show();
};
window.addEventListener('beforeunload', event => {
  if (dirty || live()) event.preventDefault();
});
showSwing(defaults);
if (location.hash === '#library') {
  history.replaceState(null, '', location.pathname + location.search);
  notebook.show();
} else {
  const params = new URLSearchParams(location.search);
  const source = params.get('source');
  if (['motion', 'serial', 'bluetooth', 'probe', 'manual', 'generator'].includes(source)) capture.open(source, params);
}
