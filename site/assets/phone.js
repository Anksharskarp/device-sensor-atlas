import { cycle, pose, valueAt } from './motion.js';

const tau = Math.PI * 2;
const white = '#f7f8fa';
const gold = getComputedStyle(document.documentElement).getPropertyValue('--bench-signal').trim();
const mono = 'monospace';

// Orthographic camera. The phone and its rings share a center of rotation.
function camera(roll) {
  const pitch = -.38, bank = .46;
  const c = Math.cos, s = Math.sin;
  return (x, y, z) => {
    const a = x * c(roll) + z * s(roll);
    const b = z * c(roll) - x * s(roll);
    const h = y * c(pitch) - b * s(pitch);
    return [a * c(bank) - h * s(bank), a * s(bank) + h * c(bank), y * s(pitch) + b * c(pitch)];
  };
}

function rect(ctx, x, y, w, h, r, fill, stroke, width = 1) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(); }
}

function dot(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ring(ctx, project, radius, tilt, ticks, color) {
  function point(phase, r) {
    const depth = r * Math.sin(phase);
    return project(r * Math.cos(phase), depth * Math.cos(tilt), depth * Math.sin(tilt));
  }
  ctx.beginPath();
  for (let i = 0; i <= 240; i++) {
    const [x, y] = point(i * tau / 240, radius);
    ctx.lineTo(x, y);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = .8;
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < ticks; i++) {
    const a = i * tau / ticks;
    const [x, y] = point(a, radius);
    const [u, v] = point(a, radius + (i % 15 ? 3 : 10));
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
  }
  ctx.stroke();
}

// Sample a family of field lines in 3D. The outer lines taper into points.
function field(ctx, time, roll) {
  const project = camera(-.26 + roll * .27);
  const phase = tau * time / cycle;
  for (let j = 0; j < 36; j++) {
    const angle = (j - 17.5) / 36;
    const radius = 303 + 34 * Math.cos(angle * 5);
    ctx.beginPath();
    for (let i = 0; i < 212; i++) {
      const a = i * tau / 212;
      const d = Math.sin(a);
      const wave = Math.sin(a * 3 - phase + angle * 3) * 20;
      const [x, y] = project(Math.cos(a) * radius, d * (angle * 250 - 48) + wave, d * 235);
      ctx.rect(x, y, 1.35, 1.35);
    }
    ctx.fillStyle = 'rgba(255,208,121,' + (.1 + .65 * Math.pow(Math.cos(angle * 3), 3)) + ')';
    ctx.fill();
  }
}

function screen(ctx, signal, time) {
  const { label, key, digits, unit } = signal;
  const v = valueAt(key, time);
  const text = (str, x, y, font, color = white) => {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.fillText(str, x, y);
  };
  text('Sensor Atlas', -96, -175, '600 15px Arial');
  for (let i = 0; i < 3; i++) rect(ctx, 79 + i * 6, -177 - 3 * i, 3, 3 + 3 * i, 1, white);
  rect(ctx, -96, -155, 192, 1, 0, '#383b3f');
  text(label, -96, -118, '500 16px Arial', '#d2d3da');
  text(v.toFixed(digits), -98, -60, '500 52px Arial');
  text(unit, 48, -61, '16px ' + mono, gold);
  for (let i = 0; i <= 8; i++) rect(ctx, i * 24 - 96, -27, .65, 128, 0, '#36383a');
  for (let i = 0; i <= 4; i++) rect(ctx, -96, -27 + i * 32, 192, .65, 0, '#36383a');
  const y = value => 37 - (key === 'field.z' ? (value - 38) * 4.7 : value * 130);
  ctx.beginPath();
  for (let i = 0; i <= 192; i++) ctx.lineTo(i - 96, y(valueAt(key, time + (i - 192) * cycle / 96)));
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  dot(ctx, 96, y(v), 4, white);
  text('−12 s', -96, 120, '11px ' + mono, '#c0c4c9');
  text('0 s', 75, 120, '11px ' + mono, '#c0c4c9');
  text('Axis  ' + key.at(-1).toUpperCase(), -96, 164, '14px ' + mono);
  text('Model', 50, 164, '14px ' + mono, gold);
  rect(ctx, -42, 208, 84, 4, 2, white);
}

function phone(ctx, project, signal, time) {
  const [a, b] = project(1, 0, 0);
  const [c, d] = project(0, 1, 0);
  const [u, v] = project(0, 0, 1);
  ctx.save();
  // Build the machined rim in depth, then inset the display on its front face.
  for (let z = -13; z <= 12; z++) {
    ctx.save();
    ctx.transform(a, b, c, d, u * z, v * z);
    const shade = z === -13 ? 228 : z === -12 || z === 12 ? 146 : 63 + Math.round(17 * Math.cos(z / 5));
    rect(ctx, -126, -245, 252, 490, 44, 'rgb(' + [shade, shade + 3, shade + 6] + ')');
    ctx.restore();
  }
  ctx.save();
  ctx.transform(u, v, c, d, a * 126, b * 126);
  for (const y of [-175, 175]) rect(ctx, -13, y, 25, 4, 0, '#1a1b1e');
  rect(ctx, -6, -107, 12, 74, 5, '#242528', '#b7babf');
  rect(ctx, -5, -106, 8, 72, 4, '#888c91');
  ctx.restore();
  ctx.transform(a, b, c, d, u * 12, v * 12);
  rect(ctx, -125, -244, 250, 488, 43, '#08090a', '#e4e6e8', 2);
  rect(ctx, -122, -241, 244, 482, 41, null, '#6d6e71');
  rect(ctx, -116, -235, 232, 470, 35, '#131517', '#26282b');
  rect(ctx, -34, -226, 68, 18, 10, '#030303');
  dot(ctx, 21, -217, 5, '#191b20');
  dot(ctx, 22, -218, 2, '#40444e');
  screen(ctx, signal, time);
  ctx.restore();
}

export function drawPhone(ctx, signal, time) {
  const { angle } = pose(time);
  const project = camera(-.63 + angle);
  ctx.save();
  ctx.scale(ctx.canvas.width / 720, ctx.canvas.height / 610);
  ctx.clearRect(0, 0, 720, 610);
  ctx.translate(360, 305);
  field(ctx, time, angle);
  ring(ctx, project, 285, .15, 180, '#7d838aa6');
  ring(ctx, project, 269, -.84, 0, '#7d838a91');
  ring(ctx, project, 308, 1.15, 120, '#c5c8ca80');
  phone(ctx, project, signal, time);
  ctx.restore();
}
