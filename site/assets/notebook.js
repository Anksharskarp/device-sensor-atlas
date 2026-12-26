import * as library from './library.js';

const get = id => document.getElementById(id);

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function row(tag, content, action, title, click) {
  const item = element(tag);
  item.className = 'row';
  const button = element('button', action);
  button.setAttribute('aria-label', action + ' ' + title);
  button.onclick = click;
  item.append(content, button);
  return item;
}

export function connectNotebook({ current, open, changed, discard, status }) {
  const memo = get('memo'), at = get('at'), label = get('mark-name');
  const browser = get('library'), saved = get('saved'), search = get('search');
  const store = get('store'), name = get('name'), group = get('group'), form = get('save-form');
  const error = get('save-error');
  let editing;
  let sequence = 0;

  function refresh() {
    const entry = current();
    const cursor = entry === editing ? at.value : 'a';
    if (entry !== editing) {
      label.value = '';
      label.setCustomValidity('');
      editing = entry;
    }
    if (memo.value !== entry.notes) memo.value = entry.notes;
    const samples = entry.run.samples[entry.key].filter(s => s.segment === entry.segment);
    at.replaceChildren();
    for (const key of ['a', 'b']) {
      const sample = samples[entry[key]];
      if (sample) at.add(new Option('Cursor ' + key.toUpperCase() + ' · ' + sample.t + ' s', key));
    }
    if (samples[entry[cursor]]) at.value = cursor;
    get('add-marker').querySelector('button').disabled = !at.value;
    get('markers').replaceChildren(...entry.markers.map(marker => {
      const text = [marker.label, marker.channel, 'Segment ' + marker.segment, marker.t + ' s'].join(' · ');
      return row('li', element('span', text), 'Remove', text, () => {
        entry.markers = entry.markers.filter(m => m !== marker);
        changed();
        refresh();
      });
    }));
  }

  memo.oninput = () => {
    current().notes = memo.value;
    changed();
  };
  label.oninput = () => label.setCustomValidity('');
  get('add-marker').onsubmit = event => {
    event.preventDefault();
    const text = label.value.trim();
    if (!text) {
      label.setCustomValidity('Enter a marker label.');
      label.reportValidity();
      return;
    }
    const entry = current();
    const { run, key, segment } = entry;
    const sample = run.samples[key].filter(s => s.segment === segment)[entry[at.value]];
    if (!sample) return;
    entry.markers = [...entry.markers, { channel: key, segment, t: sample.t, label: text }];
    label.value = '';
    changed();
    refresh();
  };

  async function show() {
    const request = ++sequence;
    const active = () => request === sequence && browser.open;
    search.value = '';
    search.oninput = null;
    saved.textContent = 'Opening library…';
    browser.showModal();
    search.focus();
    let items;
    try {
      items = await library.list();
    } catch {
      if (active()) saved.textContent = 'Could not open the library. Check browser storage permissions and try again.';
      return;
    }
    if (!active()) return;

    async function select(item, remove) {
      if (remove && !confirm('Delete “' + item.name + '” and its notes from this browser?')) return;
      const button = document.activeElement;
      saved.inert = true;
      const previous = current();
      try {
        if (remove) {
          await library.remove(item.id);
          if (current() === previous && previous.id === item.id) {
            delete previous.id;
            changed();
          }
          if (!active()) return;
          items = items.filter(i => i !== item);
          render();
          search.focus();
        } else {
          const entry = await library.read(item.id);
          if (!active() || current() !== previous || !discard()) return;
          browser.close();
          open(entry);
        }
      } catch {
        if (active()) saved.prepend(element('p', 'Could not ' + (remove ? 'delete' : 'open') + ' this run. Reopen the library and try again.'));
      } finally {
        if (active()) {
          saved.inert = false;
          if (button.isConnected && document.activeElement === document.body) button.focus();
        }
      }
    }

    function render() {
      const query = search.value.trim().toLowerCase();
      saved.replaceChildren();
      for (const item of items) {
        if (![item.name, item.group, item.notes].some(text => text?.toLowerCase().includes(query))) continue;
        const button = element('button');
        const detail = [item.group, new Date(item.updated).toLocaleString()].filter(Boolean).join(' · ');
        button.append(element('b', item.name), element('span', detail));
        button.onclick = () => select(item, false);
        saved.append(row('div', button, 'Delete', item.name, () => select(item, true)));
      }
      if (!saved.childElementCount) saved.textContent = items.length ? 'No matching runs.' : 'No runs saved in this browser yet.';
    }
    saved.inert = false;
    search.oninput = render;
    render();
  }

  async function save() {
    const request = ++sequence;
    const entry = current();
    const active = () => request === sequence && store.open && current() === entry;
    name.value = entry.run.name;
    group.value = entry.group ?? '';
    get('copy').hidden = !entry.id;
    get('groups').replaceChildren();
    error.textContent = '';
    form.inert = false;
    store.showModal();
    name.focus();
    name.select();
    form.onsubmit = async event => {
      event.preventDefault();
      const title = name.value.trim();
      if (!title || title.length > name.maxLength) {
        error.textContent = 'Enter a run name of up to ' + name.maxLength + ' characters.';
        name.focus();
        return;
      }
      if (form.inert || !active()) return;
      form.inert = true;
      try {
        const id = !entry.id || event.submitter?.value === 'copy' ? crypto.randomUUID() : entry.id;
        const run = { ...entry.run, name: title };
        const metadata = { id, run, group: group.value.trim() };
        await library.save({ ...entry, ...metadata });
        if (!active()) return;
        Object.assign(entry, metadata);
        changed(false);
        store.close();
        status('Saved in this browser.');
      } catch {
        if (active()) error.textContent = 'Could not save. Check available storage or export the readings as JSON.';
      } finally {
        if (active()) form.inert = false;
      }
    };
    try {
      const entries = await library.list();
      if (!active()) return;
      const groups = new Set(entries.map(item => item.group).filter(Boolean));
      for (const text of groups) get('groups').append(new Option(text, text));
    } catch {
      if (active()) error.textContent = 'Could not load saved groups. Check browser storage permissions and try again.';
    }
  }

  return { refresh, show, save };
}
