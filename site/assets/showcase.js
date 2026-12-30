import { signals, duration, valueAt, sampleRate } from './motion.js';
import { connectRoll } from './roll.js';
import { drawPhone } from './phone.js';
import { observePlayback } from './experiment.js';

const canvas = document.querySelector('.device canvas');
const ctx = canvas.getContext('2d');
const buttons = [...document.querySelectorAll('[data-signal]')];
const timeline = document.querySelector('#model-time');
const play = document.querySelector('#play-model');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const readout = document.querySelector('#model-reading');
const clock = document.querySelector('#model-clock');
const inspect = document.querySelector('#open-model');
const layers = document.querySelector('#layers');
const traces = buttons.map(button => {
  const line = button.querySelector('polyline');
  return { dot: button.querySelector('circle'), points: line.points };
});
const roll = connectRoll(timeline, inspect, seek);
let selected;
let playing = !motion.matches && !roll.saved;
let visible = true;
let elapsed = roll.saved?.time ?? 0;
let last;
let frame;

function draw() {
  const index = Math.round(elapsed * sampleRate);
  const t = index / sampleRate;
  if (ctx) drawPhone(ctx, selected, t, layers.valueAsNumber);
  inspect.href = '../workbench/inspect/?example=motion&channel=' + selected.key + '&at=' + t;
  readout.textContent = valueAt(selected.key, t).toFixed(selected.digits) + ' ' + selected.unit;
  clock.textContent = t.toFixed(2) + ' s';
  roll.update(t, selected.label + ' ' + readout.textContent);
  for (const { dot, points } of traces) {
    dot.setAttribute('cx', points[index].x);
    dot.setAttribute('cy', points[index].y);
  }
}

function advance(now) {
  if (last === undefined || now - last >= 1000 / 30 - 1) {
    elapsed = Math.min(duration, elapsed + (last === undefined ? 0 : Math.min(100, now - last) / 1000));
    last = now;
    draw();
    if (elapsed >= duration) {
      playing = false;
      update();
      return;
    }
  }
  frame = requestAnimationFrame(advance);
}

function update() {
  cancelAnimationFrame(frame);
  last = undefined;
  play.setAttribute('aria-label', playing ? 'Pause model' : 'Play model');
  play.classList.toggle('playing', playing);
  if (playing && visible && !document.hidden) frame = requestAnimationFrame(advance);
}

function seek(time) {
  playing = false;
  elapsed = time;
  update();
  draw();
}

function select(signal) {
  selected = signal;
  for (const item of buttons) item.setAttribute('aria-pressed', String(item.dataset.signal === selected.key));
}
select(roll.saved?.signal ?? signals[0]);
buttons.forEach((button, index) => {
  button.onclick = () => {
    select(signals[index]);
    seek(timeline.valueAsNumber);
  };
});
layers.disabled = false;
layers.oninput = draw;
play.disabled = false;
play.onclick = () => {
  if (elapsed >= duration) elapsed = 0;
  playing = !playing;
  update();
};
motion.addEventListener('change', () => { if (motion.matches) { playing = false; update(); } });
document.addEventListener('visibilitychange', update);
observePlayback(canvas, document.querySelector('.telemetry'), active => {
  visible = active;
  update();
});
new ResizeObserver(() => {
  canvas.width = Math.round(Math.min(2, devicePixelRatio) * canvas.clientWidth);
  canvas.height = Math.round(canvas.width * 610 / 720);
  draw();
}).observe(canvas);
draw();
update();
