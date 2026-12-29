import { signals, cycle, valueAt, sampleRate } from './motion.js';
import { drawPhone } from './phone.js';
import { observePlayback } from './experiment.js';

const canvas = document.querySelector('.device canvas');
const ctx = canvas.getContext('2d');
const buttons = [...document.querySelectorAll('[data-signal]')];
const timeline = document.querySelector('#model-time');
const play = document.querySelector('#play-model');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const readout = document.querySelector('#model-reading');
const inspect = document.querySelector('#open-model');
const layers = document.querySelector('#layers');
const traces = buttons.map(button => {
  const line = button.querySelector('polyline');
  return { dot: button.querySelector('circle'), points: line.points };
});
let selected = signals[0];
let playing = !motion.matches;
let visible = true;
let elapsed = 0;
let last;
let frame;

function draw() {
  const t = Math.round(elapsed * sampleRate) / sampleRate;
  if (ctx) drawPhone(ctx, selected, t, layers.valueAsNumber);
  inspect.href = '../workbench/inspect/?example=motion&channel=' + selected.key + '&at=' + t;
  readout.textContent = valueAt(selected.key, t).toFixed(selected.digits) + ' ' + selected.unit;
  timeline.value = t;
  timeline.setAttribute('aria-valuetext', t.toFixed(2) + ' seconds, ' + readout.textContent);
  for (const { dot, points } of traces) {
    const i = t / cycle * 40;
    const n = Math.floor(i);
    const a = points[n], b = points[Math.min(80, n + 1)];
    dot.setAttribute('cx', i * 1.5);
    dot.setAttribute('cy', a.y + (b.y - a.y) * (i - n));
  }
}

function advance(now) {
  if (last === undefined || now - last >= 1000 / 30 - 1) {
    elapsed = Math.min(cycle * 2, elapsed + (last === undefined ? 0 : Math.min(100, now - last) / 1000));
    last = now;
    draw();
    if (elapsed >= cycle * 2) {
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

buttons.forEach((button, index) => button.onclick = () => {
  selected = signals[index];
  for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
  draw();
});
layers.disabled = false;
layers.oninput = draw;
play.disabled = false;
play.onclick = () => {
  if (elapsed >= cycle * 2) elapsed = 0;
  playing = !playing;
  update();
};
timeline.disabled = false;
timeline.oninput = () => {
  playing = false;
  elapsed = timeline.valueAsNumber;
  update();
  draw();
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
