import { signals, cycle, valueAt, sampleRate } from './motion.js';
import { drawPhone } from './phone.js';

const canvas = document.querySelector('.device canvas');
const ctx = canvas.getContext('2d');
const buttons = [...document.querySelectorAll('[data-signal]')];
const play = document.querySelector('#play-model');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const readout = document.querySelector('#model-reading');
const inspect = document.querySelector('#open-model');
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
  if (ctx) drawPhone(ctx, selected, t);
  readout.textContent = valueAt(selected.key, t).toFixed(selected.digits) + ' ' + selected.unit;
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
    elapsed = (elapsed + (last === undefined ? 0 : Math.min(100, now - last) / 1000)) % (cycle * 2);
    last = now;
    draw();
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
  inspect.href = 'workbench/inspect/?example=motion&channel=' + selected.key;
  draw();
});
play.disabled = false;
play.onclick = () => { playing = !playing; update(); };
motion.addEventListener('change', () => { if (motion.matches) { playing = false; update(); } });
document.addEventListener('visibilitychange', update);
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(canvas);
new ResizeObserver(() => {
  canvas.width = Math.round(Math.min(2, devicePixelRatio) * canvas.clientWidth);
  canvas.height = Math.round(canvas.width * 610 / 720);
  draw();
}).observe(canvas);
draw();
update();
