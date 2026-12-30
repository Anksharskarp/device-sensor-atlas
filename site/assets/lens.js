export function lensPoints(trace, index) {
  const samples = trace.slice(Math.max(0, index - 8), index + 9);
  const center = trace[index].t;
  const radius = Math.max(center - samples[0].t, samples.at(-1).t - center);
  const values = samples.map(s => s.value);
  const min = Math.min(...values), max = Math.max(...values);
  return samples.map(({ t, value }) => [
    radius ? (t - center) / radius * 80 : 0,
    min === max ? 18 : (max - value) / (max - min) * 36,
  ]);
}

export function sampleLens(plot) {
  const guide = document.createElement('span');
  guide.className = 'sample-guide';
  guide.setAttribute('aria-hidden', 'true');
  guide.hidden = true;
  guide.innerHTML = `<span class="sample-lens"><span></span><strong></strong>
    <svg viewBox="-86 -6 172 48"><path d="M0 -5V41"/><g/></svg></span>`;
  plot.parentElement.append(guide);
  const lens = guide.firstElementChild;
  const dots = lens.querySelector('g');
  let shown;
  function hide() {
    shown = undefined;
    guide.hidden = true;
  }
  plot.addEventListener('pointerleave', hide);
  plot.addEventListener('pointercancel', hide);
  plot.addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') hide(); });
  window.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); });
  window.addEventListener('resize', hide);
  window.addEventListener('scroll', hide, { passive: true });

  function show(trace, index, x, y, time, unit) {
    if (shown === trace[index]) return;
    shown = trace[index];
    lens.querySelector('span').textContent = time + ' s';
    lens.querySelector('strong').textContent = Number(trace[index].value.toPrecision(6)) + ' ' + unit;
    dots.replaceChildren(...lensPoints(trace, index).map(([cx, cy]) => {
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('cx', cx);
      dot.setAttribute('cy', cy);
      dot.setAttribute('r', cx === 0 ? 4 : 1.8);
      return dot;
    }));
    guide.style.left = x * 100 + '%';
    guide.style.setProperty('--dot', y * 100 + '%');
    guide.hidden = false;
    const { left, top, bottom } = guide.getBoundingClientRect();
    if (bottom < 0 || top > innerHeight) return hide();
    const half = lens.offsetWidth / 2 + 10;
    lens.style.left = Math.max(half - left, Math.min(0, document.documentElement.clientWidth - half - left)) + 'px';
    // When the caption won't fit above the trace, keep it clear of the dot and the controls below.
    const height = lens.offsetHeight;
    const point = top + (bottom - top) * y;
    const above = Math.max(8, top - height - 12);
    const below = Math.max(point + 14, bottom - height - 8);
    const target = above + height + 14 <= point ? above : below;
    lens.style.top = Math.min(target, innerHeight - height - 8) - top + 'px';
  }
  return { show, hide };
}
