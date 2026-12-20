import { measurePulses } from './core/index.js';

export function connectGate(panel, redraw) {
  const level = panel.querySelector('input');
  const polarity = panel.querySelector('select');
  const output = panel.querySelector('output');
  const [back, next] = panel.querySelectorAll('button');
  const line = document.querySelector('#gate-line');
  const band = document.querySelector('#pulse');
  let index = 0;

  for (const control of [level, polarity]) control.oninput = () => { index = 0; redraw(); };
  back.onclick = () => { index--; redraw(); };
  next.onclick = () => { index++; redraw(); };

  return {
    reset(min, max, unit, initial) {
      index = 0;
      level.value = initial ?? Number((min / 2 + max / 2).toPrecision(12));
      panel.querySelector('[data-unit]').textContent = unit;
    },
    draw(trace, start, end, x, y) {
      const threshold = level.valueAsNumber;
      const valid = Number.isFinite(threshold);
      const pulses = valid ? measurePulses(trace.slice(start, end + 1),
        { segment: trace[start].segment, level: threshold, polarity: polarity.value }) : [];
      index = Math.max(0, Math.min(index, pulses.length - 1));
      const pulse = pulses[index];
      back.disabled = index === 0;
      next.disabled = index >= pulses.length - 1;
      line.style.display = valid ? '' : 'none';
      if (valid) for (const attr of ['y1', 'y2']) line.setAttribute(attr, y(threshold));
      band.setAttribute('width', pulse ? x(pulse.exit) - x(pulse.enter) : 0);
      if (pulse) band.setAttribute('x', x(pulse.enter));
      output.value = !valid ? 'Enter a level.' : !pulse ? 'Include both crossings between the cursors.'
        : 'Pulse ' + (index + 1) + ' of ' + pulses.length + ' · ' + Number(pulse.durationSeconds.toPrecision(6))
          + ' s · ' + pulse.enter.toFixed(5) + ' to ' + pulse.exit.toFixed(5) + ' s';
    },
  };
}
