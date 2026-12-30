import { channelCsv, integrateInterval, measureInterval, traceEnvelope } from './core/index.js';
import { signals } from './motion.js';
import { channelOverview } from './channels.js';
import { connectGate } from './gate.js';
import { connectSource } from './source.js';
import { sampleLens } from './lens.js';
import { nearestIndex, timeAxis } from './experiment.js';

const get = id => document.getElementById(id);
const chart = get('single-trace');
const field = chart.parentElement;
const controls = [...document.querySelectorAll('.cursor-reading')].map(row => {
  const key = row.dataset.cursor;
  const [back, next] = row.querySelectorAll('button');
  const marker = field.querySelector('[data-marker="' + key + '"]');
  return { key, back, next, marker, input: row.querySelector('input'), label: row.querySelector('output') };
});
const cursors = controls.map(control => control.input);
const lens = sampleLens(chart);
let selection;
let trace;
let axis;
let drawTrace;
let y;
let moving;
const overview = channelOverview(get('channel-overview'), document.querySelector('[data-channel]'));
const gate = connectGate(get('gate'), measure);

function display(number) {
  return String(Number(number.toPrecision(6)));
}

function metric(id, value, unit) {
  const suffix = document.createElement('small');
  suffix.textContent = unit;
  get(id).replaceChildren(display(value) + ' ', suffix);
}

function measure() {
  if (!trace?.length) return;
  const { x } = axis;
  const { run, channel, segment } = selection;
  const { unit, quantity } = run.channels[channel];
  const indices = cursors.map(input => input.valueAsNumber);
  const endpoints = indices.map(i => trace[i]);
  overview.update(channel, endpoints);
  const [a, b] = endpoints.map(sample => sample.t);
  gate.draw(trace, Math.min(...indices), Math.max(...indices), x, y);
  const area = integrateInterval(trace, segment, a, b, { interpolation: get('interpolation').value });
  const stats = measureInterval(trace, segment, a, b);
  const watts = unit === 'W' && quantity === 'power';
  get('area-label').textContent = watts ? 'Energy' : 'Integral';
  const integralUnit = unit === 'rad/s' ? 'rad' : unit + '·s';
  if (area) {
    metric('area', watts ? area.area / 3600 : area.area, watts ? 'Wh' : integralUnit);
    metric('time-mean', area.timeMean, unit);
  } else {
    get('area').textContent = get('time-mean').textContent = 'No interval';
  }
  metric('coverage', area?.coveredSeconds ?? 0, 's');
  get('raw-stats').textContent = stats.count + ' samples · Min ' + display(stats.min) + ' · Max ' + display(stats.max) + ' · Sample mean ' + display(stats.sampleMean) + ' ' + unit;
  get('band').setAttribute('x', Math.min(x(a), x(b)));
  get('band').setAttribute('width', Math.abs(x(b) - x(a)));
  endpoints.forEach(({ t, value }, i) => {
    const { label, input, back, next, marker } = controls[i];
    label.value = t + ' s · ' + display(value) + ' ' + unit;
    label.title = t + ' s · ' + value + ' ' + unit;
    input.setAttribute('aria-valuetext', t + ' seconds, ' + display(value) + ' ' + unit);
    back.disabled = indices[i] === 0;
    next.disabled = indices[i] === trace.length - 1;
    const { width, height } = chart.viewBox.baseVal;
    marker.style.left = x(t) * 100 / width + '%';
    marker.style.setProperty('--dot', y(value) * 100 / height + '%');
  });
}

function show(next) {
  moving = undefined;
  lens.hide();
  field.dataset.active = 'a';
  for (const link of document.querySelectorAll('.examples a')) {
    if (next?.isExample && link.search === '?example=' + example) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
  selection = next;
  overview.show(next?.run);
  trace = next?.run.samples[next.channel].filter(s => s.segment === next.segment);
  get('inspect-result').hidden = !trace?.length;
  get('inspection-status').textContent = next && !trace.length ? 'No samples in this channel.' : '';
  if (!trace?.length) {
    if (next) overview.update(next.channel);
    return;
  }
  const first = trace[0], last = trace.at(-1);
  const width = chart.viewBox.baseVal.width;
  const points = trace.length === 1 ? trace : traceEnvelope(trace, next.segment, first.t, last.t, width);
  let min = first.value, max = min;
  for (const s of points) { min = Math.min(min, s.value); max = Math.max(max, s.value); }
  axis = timeAxis(first.t, last.t, width, 4);
  const { x } = axis;
  const level = Number(query.get('level'));
  gate.reset(min, max, next.run.channels[next.channel].unit,
    next.isExample && example === 'gate' && level > min && level < max ? level : undefined);
  y = v => min === max ? (v === min ? 90 : -1) : 5 + (max - v) / (max - min) * 170;
  drawTrace = () => {
    const vertices = [];
    const hold = get('interpolation').value === 'previous';
    for (const [i, sample] of points.entries()) {
      const time = x(sample.t);
      if (hold && i > 0) vertices.push(time + ',' + y(points[i - 1].value));
      vertices.push(time + ',' + y(sample.value));
    }
    document.querySelector('#single-trace polyline').setAttribute('points', vertices.join(' '));
  };
  drawTrace();
  get('scope-label').textContent = next.channel + ' · ' + display(min) + ' to ' + display(max) + ' ' + next.run.channels[next.channel].unit;
  get('first-time').textContent = display(first.t) + ' s';
  get('last-time').textContent = display(last.t) + ' s';
  cursors.forEach((input, i) => {
    input.max = trace.length - 1;
    input.value = i ? input.max : 0;
    input.disabled = trace.length === 1;
  });
  const at = Number(query.get('at'));
  if (next.isExample && example === 'motion' && next.channel === channel && at >= first.t && at <= last.t) {
    cursors[0].value = nearestIndex(trace, at);
  }
  measure();
}

function preview(index) {
  const { t, value } = trace[index];
  const { width, height } = chart.viewBox.baseVal;
  lens.show(trace, index, axis.x(t) / width, y(value) / height, t, selection.run.channels[selection.channel].unit);
}

for (const { input, back, next, key } of controls) {
  function step(delta) {
    lens.hide();
    field.dataset.active = key;
    input.valueAsNumber += delta;
    measure();
  }
  back.onclick = () => step(-1);
  next.onclick = () => step(1);
  input.onfocus = () => { field.dataset.active = key; };
  input.oninput = () => {
    field.dataset.active = key;
    measure();
    preview(input.valueAsNumber);
  };
  input.onblur = input.onpointerup = input.onpointercancel = lens.hide;
}
get('full-interval').onclick = () => {
  lens.hide();
  field.dataset.active = 'a';
  cursors[0].value = 0;
  cursors[1].value = cursors[1].max;
  measure();
};

function sourceTime(event) {
  const bounds = chart.getBoundingClientRect();
  const px = (event.clientX - bounds.left) * chart.viewBox.baseVal.width / bounds.width;
  return axis.time(px);
}
function placeCursor(index) {
  if (moving.input.valueAsNumber === index) return;
  moving.input.value = index;
  measure();
}
chart.onpointerdown = event => {
  if (event.button !== 0 || !event.isPrimary || !trace?.length) return;
  const time = sourceTime(event);
  const [a, b] = cursors.map(input => trace[input.valueAsNumber].t);
  if (a !== b) field.dataset.active = Math.abs(time - a) <= Math.abs(time - b) ? 'a' : 'b';
  const input = get('cursor-' + field.dataset.active);
  moving = { input, start: event.clientX, dragging: event.pointerType !== 'touch' };
  chart.setPointerCapture(event.pointerId);
  const index = nearestIndex(trace, time);
  if (moving.dragging) placeCursor(index);
  preview(index);
};
chart.onpointermove = event => {
  if (!trace?.length || !event.isPrimary) return;
  const index = nearestIndex(trace, sourceTime(event));
  if (moving && chart.hasPointerCapture(event.pointerId)) {
    // Let a vertical swipe scroll past the plot without changing the interval.
    if (Math.abs(event.clientX - moving.start) >= 6) moving.dragging = true;
    if (moving.dragging) placeCursor(index);
  }
  preview(index);
};
chart.onpointerup = event => {
  if (moving && chart.hasPointerCapture(event.pointerId)) placeCursor(nearestIndex(trace, sourceTime(event)));
};
chart.onlostpointercapture = () => { moving = undefined; };
get('interpolation').onchange = () => {
  if (!trace?.length) return;
  drawTrace();
  measure();
};
get('csv').onclick = () => {
  const { run, channel } = selection;
  const url = URL.createObjectURL(new Blob([channelCsv(run, channel)], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = channel + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
const query = new URLSearchParams(location.search);
const example = ['gate', 'motion'].includes(query.get('example')) ? query.get('example') : 'power';
const file = example + '.json';
document.querySelector('[data-source] a').href = file;
const channel = query.get('channel') ?? (example === 'motion' ? signals[0].key : undefined);
get('restore').onclick = connectSource(document.querySelector('[data-source]'), file, show, channel);
