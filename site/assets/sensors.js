import { format } from './scope.js';

const get = id => document.getElementById(id);

export function sensors(entry, trace, live, select) {
  const { run, key, segment } = entry;
  const channels = get('sensors');
  channels.hidden = !!entry.settings;
  if (channels.hidden) return;
  const selected = run.channels[key];
  const list = get('sensor-list');
  const keys = Object.keys(run.channels);
  const description = channel => [channel.quantity.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase(), channel.clock, channel.timestampKind === 'receipt' ? 'receipt time' : 'source time'].join(' · ');
  const shown = [...list.children];
  if (shown.length !== keys.length || keys.some((id, i) => shown[i].dataset.key !== id)) {
    list.replaceChildren(...keys.map(id => {
      const button = document.createElement('button');
      button.dataset.key = id;
      const name = document.createElement('b');
      name.textContent = id;
      button.append(name, document.createElement('strong'), document.createElement('small'));
      button.onclick = () => select(id);
      return button;
    }));
  }
  for (const button of list.children) {
    const id = button.dataset.key, samples = run.samples[id];
    button.disabled = !samples.length;
    button.setAttribute('aria-pressed', String(key === id));
    button.querySelector('small').textContent = description(run.channels[id]);
    const latest = samples.at(-1);
    button.querySelector('strong').textContent = live && latest ?
      format(latest.value) + ' ' + run.channels[id].unit : run.channels[id].unit;
  }
  const options = keys.filter(id => {
    const other = run.channels[id];
    return id !== key && other.clock === selected.clock &&
      (other.timestampKind ?? 'source') === (selected.timestampKind ?? 'source') &&
      run.samples[id].some(s => s.segment === segment && s.t >= trace[0].t && s.t <= trace.at(-1).t);
  });
  const second = get('second');
  second.parentElement.hidden = !options.length || live;
  second.replaceChildren(new Option('None', ''), ...options.map(id => new Option(id + ' (' + run.channels[id].unit + ')', id)));
  if (options.includes(entry.second)) second.value = entry.second;
  else delete entry.second;
}
