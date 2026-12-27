import { createSignalRun, measurePeriod } from './core/index.js';
import { signals } from './motion.js';
import { drawPhone } from './phone.js';

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const story = document.querySelector('main');
const stage = document.querySelector('.stage');
const pages = [...document.querySelectorAll('.copy section')];
const buttons = [...document.querySelectorAll('.steps button')];
const play = document.querySelector('.play');
const next = document.querySelector('.next');
const progress = document.querySelector('.line div');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const samples = createSignalRun({ frequency: Number(canvas.dataset.frequency) }).samples.voltage;
const measurement = measurePeriod(samples, { segment: 0 });
const cycle = Math.round(measurement.periodSeconds / samples[1].t);
const clamp = value => Math.min(1, Math.max(0, value));
const smooth = t => t * t * (3 - 2 * t);
let time = .65, last, frame, position = 0, active = -1, distance = 1;
let paused = motion.matches;

function scope(alpha) {
  ctx.save();
  ctx.scale(2, 2);
  ctx.globalAlpha = alpha;
  ctx.translate(360, 305);
  ctx.scale(.8 + alpha * .2, .8 + alpha * .2);
  ctx.translate(-360, -305);
  const x = i => 62 + i * 200 / cycle;
  const y = v => 305 - 69 * v;
  const start = Math.floor(time / samples[1].t) % cycle;
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#30343b';
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) {
    ctx.moveTo(x(i * cycle / 4), 118);
    ctx.lineTo(x(i * cycle / 4), 492);
  }
  for (let i = -2; i <= 2; i++) {
    ctx.moveTo(62, y(i));
    ctx.lineTo(662, y(i));
  }
  ctx.stroke();
  // Recede by one acquired sample per layer. Only the front trace is measured.
  ctx.save();
  ctx.strokeStyle = '#80d4ff';
  for (let depth = 1; depth < 32; depth++) {
    ctx.globalAlpha = alpha * .34 * (1 - depth / 32) ** 2;
    ctx.beginPath();
    for (let i = 0; i <= cycle * 3; i++) {
      ctx.lineTo(x(i) + depth * 1.3, y(samples[i + start + cycle - depth].value) - depth * 2.4);
    }
    ctx.stroke();
  }
  ctx.restore();
  const cursor = (point, text) => {
    ctx.fillStyle = '#b3b8c2';
    ctx.font = '15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(text, x(point), 527);
    ctx.strokeStyle = '#d1d3d8';
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(x(point), 126);
    ctx.lineTo(x(point), 490);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  cursor(cycle, 'A');
  cursor(cycle * 2, 'B');
  ctx.fillStyle = '#f7f8fa';
  ctx.font = '22px monospace';
  ctx.fillText(measurement.periodSeconds.toFixed(3) + ' s', x(cycle * 1.5), 95);
  ctx.fillStyle = '#b3b8c2';
  ctx.font = '15px monospace';
  ctx.fillText('+2 V', 62, 95);
  ctx.fillText('−2 V', 62, 528);
  ctx.fillText(Number(measurement.frequencyHz.toFixed(2)) + ' Hz', 660, 95);
  ctx.strokeStyle = '#ffb54e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= cycle * 3; i++) ctx.lineTo(x(i), y(samples[i + start].value));
  ctx.stroke();
  for (const i of [cycle, cycle * 2]) {
    ctx.fillStyle = '#090a0b';
    ctx.beginPath();
    ctx.arc(x(i), y(samples[i + start].value), 6, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function render(now) {
  frame = undefined;
  if (document.hidden) return;
  if (!paused && last !== undefined && now - last < 1000 / 30 - 1) {
    frame = requestAnimationFrame(render);
    return;
  }
  if (!paused && last !== undefined) time += Math.min(now - last, 80) / 1000;
  last = now;
  const step = paused ? active : position;
  const phase = smooth(clamp((step - .18) / .67));
  const plot = smooth(clamp((step - 1.16) / .68));
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (plot < 1) {
      ctx.save();
      ctx.globalAlpha = 1 - plot;
      drawPhone(ctx, signals[0], time, phase);
      ctx.restore();
    }
    if (plot > 0) scope(plot);
  }
  if (!paused) frame = requestAnimationFrame(render);
}

function update() {
  distance = Math.max(1, story.offsetHeight - stage.offsetHeight);
  position = clamp(window.scrollY / distance) * 2;
  const index = Math.round(position);
  if (active !== index) {
    active = index;
    pages.forEach((page, i) => {
      page.inert = i !== active;
      buttons[i].setAttribute('aria-pressed', i === active);
    });
    next.classList.toggle('done', index === 2);
    next.firstChild.textContent = index === 2 ? 'Top ' : 'Scroll ';
  }
  const delta = position - active;
  const page = pages[active];
  for (const other of pages) if (other !== page) other.style.opacity = 0;
  page.style.opacity = paused ? 1 : 1 - .32 * smooth(clamp((Math.abs(delta) - .22) / .28));
  page.style.transform = paused ? 'none' : `translateY(${-delta * 52}px)`;
  progress.style.transform = 'scaleX(' + position / 2 + ')';
  if (!frame) frame = requestAnimationFrame(render);
}

function playback(value) {
  paused = value;
  last = undefined;
  play.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation');
  play.classList.toggle('paused', paused);
  update();
}

function jump(i) {
  window.scrollTo({ top: Math.round(distance * i / 2), behavior: paused ? 'instant' : 'smooth' });
}
buttons.forEach((button, i) => button.onclick = () => jump(i));
next.onclick = () => jump((active + 1) % pages.length);
play.onclick = () => playback(!paused);
motion.onchange = () => playback(motion.matches);
window.addEventListener('resize', update);
window.addEventListener('scroll', update, { passive: true });
document.addEventListener('visibilitychange', () => {
  cancelAnimationFrame(frame);
  frame = last = undefined;
  update();
});
if (location.hash === '#library') location.replace('./workspace/#library');
playback(paused);
