import { createSignalRun } from './core/index.js';
import { cycle, pose, sampleRate } from './motion.js';
import { gyroscope, transition } from './gyroscope.js';
import { explorer } from './explorer.js';

const get = id => document.getElementById(id);
const clamp = v => Math.max(0, Math.min(1, v));
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const gimbal = get('gimbal');
const canvas = gimbal.querySelector('canvas');
const play = get('play');
const slider = get('time');
const stage = document.querySelector('.stage');
const playbackBar = document.querySelector('.playback');
const intro = document.querySelector('.intro');
const rate = get('rate');
const peak = pose(0).rotation.y;
const inspect = document.querySelector('.inspect');
const motionRun = inspect.href;
const timestamp = get('timestamp');
const menu = get('menu');
menu.hidden = false;
menu.onclick = () => menu.setAttribute('aria-expanded', menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    menu.setAttribute('aria-expanded', 'false');
    menu.focus();
  }
});
function dismiss(event) {
  if (!event.target.closest('header')) menu.setAttribute('aria-expanded', 'false');
}
document.addEventListener('focusin', dismiss);
document.addEventListener('pointerdown', dismiss);

let frame, last, elapsed = .86, draw;
let playing = !motion.matches;
let visible = true;
const model = explorer(canvas, motion, () => {
  playback(false);
  elapsed = slider.valueAsNumber;
  return { draw, t: elapsed };
}, schedule);

function render(now) {
  frame = undefined;
  if (document.hidden || !visible || model.open) return;
  if (playing) frame = requestAnimationFrame(render);
  if (last && playing && now - last < 32) return;
  if (last && playing) elapsed = (elapsed + Math.min(100, now - last) / 1000) % (2 * cycle);
  last = now;
  const t = Math.round(elapsed * sampleRate) / sampleRate;
  const { angle, rotation } = pose(t);
  const value = rotation.y.toFixed(3);
  rate.textContent = value;
  if (!playing) timestamp.textContent = t.toFixed(2) + ' s';
  slider.value = t;
  inspect.href = motionRun + '&at=' + t;
  slider.setAttribute('aria-valuetext', t.toFixed(2) + ' seconds, ' + value + ' radians per second');
  slider.parentElement.style.setProperty('--x', (t / slider.max) * 100 + '%');
  slider.parentElement.style.setProperty('--y', (26 - rotation.y * 20 / peak) * 100 / 52 + '%');

  const sticky = getComputedStyle(stage).position === 'sticky';
  const p = motion.matches ? 0 : clamp(window.scrollY / stage.offsetHeight / (sticky ? .88 : 1));
  const { travel, spread } = transition(p);
  if (sticky) gimbal.style.transform = 'translate(' + (-60.3 * travel) + '%, ' + (-50 + travel * 4) + '%) scale(' + (1 + spread * .35) + ')';
  else gimbal.style.transform = '';
  if (draw) {
    const zoom = gimbal.clientWidth < innerWidth ? .84 + travel * .055 : 1;
    draw(angle, travel, t * Math.PI / 2, { zoom, spread: sticky ? spread : 0 });
    gimbal.classList.add('ready');
  }
}

function scroll() {
  const fraction = window.scrollY / stage.offsetHeight;
  fade(playbackBar, 1 - fraction * 8);
  fade(intro, 3.4 - fraction * 10);
  schedule();
}

function fade(element, opacity) {
  element.style.setProperty('--opacity', clamp(opacity));
  element.classList.toggle('retired', opacity <= 0);
}

function schedule() {
  if (frame === undefined) frame = requestAnimationFrame(render);
}
function playback(active) {
  playing = active;
  play.setAttribute('aria-label', playing ? 'Pause simulation' : 'Play simulation');
  play.classList.toggle('playing', playing);
  last = undefined;
  schedule();
}
function prepare() {
  draw = gyroscope(canvas);
  get('explore').hidden = !draw || !model.showModal;
  schedule();
}
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  draw = null;
  gimbal.classList.remove('ready');
  if (model.open) model.close();
  get('explore').hidden = true;
});
canvas.addEventListener('webglcontextrestored', prepare);
play.onclick = () => playback(!playing);
slider.oninput = () => {
  elapsed = slider.valueAsNumber;
  playback(false);
};
play.disabled = slider.disabled = false;
motion.onchange = () => playback(!motion.matches);
document.addEventListener('visibilitychange', () => { last = undefined; schedule(); });
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  last = undefined;
  schedule();
}).observe(stage);
window.addEventListener('resize', scroll);
window.addEventListener('scroll', scroll, { passive: true });
if (location.hash === '#library') location.replace('./workspace/#library');
playback(playing);
scroll();
prepare();

const frequency = get('frequency');
const shape = get('shape');
const plot = document.querySelector('.wave canvas');
const ctx = plot.getContext('2d');
let points, phaseSamples, pending;

// A stack of time-shifted copies shows the phase. The front edge is the sampled voltage.
function wave() {
  pending = false;
  if (!ctx) return;
  const rect = plot.getBoundingClientRect();
  if (rect.bottom < 0 || rect.top > innerHeight) return;
  const progress = motion.matches ? .5 : clamp((innerHeight - rect.top) / (innerHeight + rect.height));
  const depth = 90 + 250 * progress;
  const count = Math.round(Math.max(1.5, 1/frequency.valueAsNumber) / points[1].t);
  ctx.clearRect(0,0,plot.width,plot.height);
  for (let j = 52; j >= 0; j--) {
    const fraction = j / 52;
    const offset = Math.round(fraction * phaseSamples);
    const left = 12 + fraction * 185;
    const base = 646 - fraction * depth;
    ctx.beginPath();
    for (let i = 0; i <= count; i++) {
      const x = left + i / count * 1025;
      const y = base - points[i + offset].value * 109;
      ctx.lineTo(x,y);
    }
    ctx.strokeStyle = j ? 'rgba(22,28,34,' + (.15 + .65 * (1 - fraction)) + ')' : '#b05005';
    ctx.lineWidth = j ? 1.8 : 5;
    ctx.stroke();
  }
}
function redraw() {
  if (!pending) requestAnimationFrame(wave);
  pending = true;
}
function signal() {
  const hz = frequency.valueAsNumber;
  points = createSignalRun({ shape: shape.value, frequency: hz }).samples.voltage;
  phaseSamples = .32 / (points[1].t * hz);
  get('period').textContent = (1/hz).toFixed(3) + ' s';
  get('hz').textContent = hz + ' Hz';
  frequency.setAttribute('aria-valuetext', hz + ' hertz');
  get('generate').href = 'workspace/?source=generator&frequency=' + hz + '&shape=' + shape.value;
  redraw();
}
shape.onchange = frequency.oninput = signal;
window.addEventListener('scroll', redraw, { passive: true });
window.addEventListener('resize', redraw);
motion.addEventListener('change', redraw);
signal();
