// A cursor time is meaningful only within its source clock and segment.
export function exact(samples, target) {
  let low = 0, high = samples.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const s = samples[mid];
    if (s.segment < target.segment || (s.segment === target.segment && s.t < target.t)) low = mid + 1;
    else high = mid;
  }
  const match = samples[low];
  return match?.segment === target.segment && match.t === target.t ? match.value : null;
}

export function channelOverview(panel, selector) {
  const body = panel.querySelector('tbody');
  let current;
  let rows;

  function show(run) {
    if (run === current) return;
    current = run;
    body.replaceChildren();
    panel.hidden = !run || Object.keys(run.channels).length < 2;
    if (panel.hidden) return;
    rows = Object.entries(run.channels).map(([key, channel]) => {
      const row = body.insertRow();
      const button = document.createElement('button');
      button.textContent = key;
      button.onclick = () => {
        selector.value = key;
        selector.dispatchEvent(new Event('change'));
        selector.focus();
      };
      row.insertCell().append(button);
      row.insertCell().textContent = channel.unit;
      row.insertCell().textContent = channel.clock;
      const samples = run.samples[key];
      row.insertCell().textContent = samples.length;
      const a = row.insertCell(), b = row.insertCell();
      return { key, channel, samples, a, b, button };
    });
  }

  function update(key, endpoints) {
    if (panel.hidden) return;
    const selected = current.channels[key];
    for (const row of rows) {
      row.button.setAttribute('aria-pressed', String(row.key === key));
      const same = row.channel.clock === selected.clock &&
        (row.channel.timestampKind ?? 'source') === (selected.timestampKind ?? 'source');
      for (const [i, cell] of [row.a, row.b].entries()) {
        const value = same && endpoints ? exact(row.samples, endpoints[i]) : null;
        cell.textContent = value === null ? '—' : String(Number(value.toPrecision(6)));
      }
    }
  }

  return { show, update };
}
