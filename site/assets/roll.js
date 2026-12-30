import { duration, nextTurn, sampleRate, signals, valueAt } from './motion.js';

export function rotationTrace() {
  const { key, unit } = signals[0];
  const peak = valueAt(key, 0);
  const samples = Array.from({ length: duration * sampleRate + 1 }, (_, i) => {
    const t = i / sampleRate;
    const value = valueAt(key, t);
    return { t, value, y: 26 - value / peak * 20 };
  });
  return { key, unit, peak, samples };
}

export function connectRoll(slider, inspect, seek) {
  const previous = document.getElementById('previous-sample');
  const next = document.getElementById('next-sample');
  const turn = document.getElementById('turn');
  const label = turn.querySelector('span');
  const status = document.getElementById('sample-status');
  const current = () => Math.round(slider.valueAsNumber * sampleRate);

  function move(index) {
    seek(index / sampleRate);
    status.textContent = slider.getAttribute('aria-valuetext');
  }
  previous.onclick = () => move(current() - 1);
  next.onclick = () => move(current() + 1);
  turn.onclick = () => move(nextTurn(current()));
  turn.disabled = slider.disabled = false;
  slider.oninput = () => seek(slider.valueAsNumber);

  inspect.onclick = () => {
    seek(slider.valueAsNumber);
    const channel = new URL(inspect.href).searchParams.get('channel');
    history.replaceState({ ...history.state, roll: { index: current(), channel } }, '');
  };

  function update(time, reading) {
    slider.value = time;
    slider.setAttribute('aria-valuetext', time.toFixed(2) + ' seconds, ' + reading);
    previous.disabled = time === 0;
    next.disabled = time === duration;
    const index = current();
    const action = nextTurn(index) <= index ? 'First turning point' : 'Next turning point';
    if (label.textContent !== action) label.textContent = action;
  }

  // A browser can rebuild the demonstration when returning from the inspector.
  const { index, channel } = history.state?.roll ?? {};
  const signal = signals.find(s => s.key === channel);
  const saved = signal && Number.isInteger(index) && index >= 0 && index <= duration * sampleRate
    ? { signal, time: index / sampleRate } : null;
  return { update, saved };
}
