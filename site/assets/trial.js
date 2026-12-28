import { list, read } from './library.js';
import { alignTraces } from './core/index.js';

const get = id => document.getElementById(id);
const message = text => { get('compare-msg').textContent = text; };

function origins(select, entry, key, segment) {
  const first = entry.run.samples[key].find(s => s.segment === segment);
  const markers = entry.markers.filter(m => m.channel === key && m.segment === segment);
  select.replaceChildren(new Option('Start · ' + first.t + ' s', first.t),
    ...markers.map(m => new Option(m.label + ' · ' + m.t + ' s', m.t)));
}

function aligned(entry, other, { key, segment, origin, reference }) {
  const pair = alignTraces({ run: entry.run, channel: entry.key, segment: entry.segment, origin: reference },
    { run: other.run, channel: key, segment, origin });
  return { name: other.run.name, segment, samples: pair.trial, overlay: true };
}

export function connectComparison(current, show, status) {
  const trial = get('trial'), channel = get('other-channel'), segment = get('other-segment');
  const apply = get('overlay-run');
  let other, sequence = 0;

  async function restore(entry) {
    const settings = entry.comparison;
    if (!settings) return;
    try {
      const saved = await read(settings.id);
      if (entry === current() && settings === entry.comparison) show(aligned(entry, saved, settings));
    } catch {
      if (entry === current() && settings === entry.comparison) {
        delete entry.comparison;
        status('Could not reopen the comparison. Choose another saved run in Compare.');
      }
    }
  }

  function chooseSegment() {
    message('');
    origins(get('trial-origin'), other, channel.value, Number(segment.value));
    apply.disabled = false;
  }
  function chooseChannel() {
    const parts = new Set(other.run.samples[channel.value].map(s => s.segment));
    segment.replaceChildren(...Array.from(parts, part => new Option('Segment ' + part, part)));
    const settings = current().comparison;
    if (settings?.id === other.id && settings.key === channel.value) segment.value = settings.segment;
    chooseSegment();
  }
  async function chooseTrial() {
    const request = ++sequence;
    apply.disabled = true;
    for (const field of [channel, segment, get('trial-origin')]) field.replaceChildren();
    if (!trial.value) return message('Save a run to compare it with this one.');
    try {
      const entry = await read(trial.value);
      if (request !== sequence) return;
      other = entry;
      const keys = Object.keys(other.run.samples).filter(k => other.run.samples[k].length);
      channel.replaceChildren(...keys.map(key => new Option(key, key)));
      const settings = current().comparison;
      const key = settings?.id === entry.id ? settings.key : current().key;
      if (keys.includes(key)) channel.value = key;
      chooseChannel();
      if (settings?.id === entry.id) {
        const input = get('trial-origin');
        if ([...input.options].some(o => Number(o.value) === settings.origin)) input.value = settings.origin;
      }
    } catch {
      if (request === sequence) message('Could not read this run. Reopen Compare to try again.');
    }
  }
  async function refresh() {
    const request = ++sequence;
    const entry = current();
    origins(get('ref-origin'), entry, entry.key, entry.segment);
    const last = entry.comparison?.id ?? trial.value;
    const reference = get('ref-origin');
    if ([...reference.options].some(o => Number(o.value) === entry.comparison?.reference)) {
      reference.value = entry.comparison.reference;
    }
    trial.replaceChildren();
    apply.disabled = true;
    try {
      const items = (await list()).filter(item => item.id !== entry.id);
      if (sequence !== request) return;
      trial.replaceChildren(...items.map(item => new Option([item.group, item.name].filter(Boolean).join(' / '), item.id)));
      if (items.some(item => item.id === last)) trial.value = last;
      chooseTrial();
    } catch {
      if (sequence === request) message('Could not open the run library. Check browser storage permissions.');
    }
  }
  trial.onchange = chooseTrial;
  channel.onchange = chooseChannel;
  segment.onchange = chooseSegment;
  get('remove-overlay').onclick = () => {
    delete current().comparison;
    show(null);
  };
  apply.onclick = () => {
    const entry = current();
    try {
      const settings = { id: other.id, key: channel.value, segment: Number(segment.value),
        reference: Number(get('ref-origin').value), origin: Number(get('trial-origin').value) };
      const line = aligned(entry, other, settings);
      entry.comparison = settings;
      show(line);
    } catch (error) {
      message(error.message);
    }
  };
  return { refresh, restore };
}
