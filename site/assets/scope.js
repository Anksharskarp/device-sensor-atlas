import { traceEnvelope } from './core/index.js';

export function format(value, digits = 5) {
  return Number.isFinite(value) ? String(Number(value.toPrecision(digits))) : '—';
}

function axis(points) {
  let low = Infinity, high = -Infinity;
  for (const { value } of points) {
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  const bipolar = low < 0 && high > 0 && Math.abs((high + low) / (high - low)) < .5;
  const extent = bipolar ? Math.max(-low, high) * 2 : high - low || Math.abs(high) || 1;
  const power = 10 ** Math.floor(Math.log10(extent / 6));
  const step = ([1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(s => s * power >= extent / 6) ?? 10) * power;
  const start = bipolar ? -3 * step : low === high ? low - 3 * step : Math.floor(low / step) * step;
  return { start, step: high > start + 6 * step ? (Math.ceil(high / step) * step - start) / 6 : step };
}

export function drawScope(canvas, lines, start, end, guides, markers) {
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const ratio = Math.max(2, window.devicePixelRatio);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  ctx.font = '12px ui-monospace, monospace';
  const shown = lines.map(line => {
    const points = end > start ? traceEnvelope(line.samples, line.segment, start, end, Math.ceil(width)) :
      line.samples.filter(s => s.t === start);
    return { ...line, points, scale: points.length ? axis(points) : null };
  });
  if (shown[1]?.overlay) shown[0].scale = axis(shown.flatMap(line => line.points));
  const labels = scale => Array.from({ length: 7 }, (_, i) => {
    const v = scale.start + scale.step * i;
    const digits = Math.ceil(Math.log10(Math.abs(v) / scale.step)) + 2;
    return Math.abs(v) < scale.step * 1e-6 ? '0' : format(v, Math.min(16, Math.max(4, digits)));
  });
  const gutter = scale => Math.max(26, ...labels(scale).map(label => ctx.measureText(label).width + 12));
  const left = gutter(shown[0].scale);
  const right = shown[1]?.scale && !shown[1].overlay ? gutter(shown[1].scale) : 18;
  const top = 23, bottom = height - 42;
  const span = width - left - right;
  const x = t => left + (end === start ? .5 : (t - start) / (end - start)) * span;
  const y = (v, scale) => bottom - (v - scale.start) / (6 * scale.step) * (bottom - top);
  function rule(x1, y1, x2, y2, color) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  for (let i = 0; i <= 12; i++) {
    const pos = top + (bottom - top) * i / 12;
    rule(left, pos, width - right, pos, i % 2 ? '#1e2125' : '#2c2f34');
  }
  const relative = Math.max(Math.abs(start), Math.abs(end)) > 1000 || (end - start) < Math.abs(start) / 100;
  const divisions = Math.max(1, Math.min(12, Math.floor(span / (relative ? 80 : 54))));
  const ticks = [12, 10, 8, 6, 5, 4, 3, 2, 1].find(n => n <= divisions && (end - start) % n === 0) ?? Math.min(4, divisions);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#a1a7b1';
  for (let i = 0; i <= ticks * 2; i++) {
    const pos = left + span * i / (ticks * 2);
    rule(pos, top, pos, bottom, i % 2 ? '#1e2125' : '#2c2f34');
    if (i % 2 === 0 && end > start) {
      const text = format((relative ? 0 : start) + (end - start) * i / (ticks * 2), relative ? 4 : 6);
      const margin = ctx.measureText(text).width / 2;
      ctx.fillText(text, Math.min(width - margin, Math.max(margin, pos)), bottom + 19);
    }
  }
  ctx.fillText(relative ? 'Elapsed (s) from ' + start + ' s' : 'Time (s)', width / 2, bottom + 40, width);
  for (const [i, line] of shown.entries()) {
    if (!line.scale || line.overlay) continue;
    ctx.textAlign = i ? 'left' : 'right';
    ctx.fillStyle = shown[1] && !shown[1].overlay ? line.color : '#afb4bc';
    labels(line.scale).forEach((text, n) => {
      const pos = bottom - n * (bottom - top) / 6;
      if (!i && text === '0') rule(left, pos, width - right, pos, '#43474f');
      ctx.fillText(text, i ? width - right + 10 : left - 10, pos + 4);
    });
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(left - 4, top - 4, span + 8, bottom - top + 8);
  ctx.clip();
  for (const { points, color, scale, overlay } of shown.toReversed()) {
    if (!points.length) continue;
    ctx.beginPath();
    ctx.lineWidth = 2.1;
    ctx.lineJoin = 'round';
    ctx.setLineDash(overlay ? [6, 4] : []);
    ctx.strokeStyle = ctx.fillStyle = color;
    for (const point of points) {
      const px = x(point.t), py = y(point.value, overlay ? shown[0].scale : scale);
      if (points.length > 1) ctx.lineTo(px, py);
      else ctx.arc(px, py, 3, 0, Math.PI * 2);
    }
    if (points.length > 1) ctx.stroke();
    else ctx.fill();
  }
  ctx.setLineDash([6, 4]);
  for (const [a, b] of guides) rule(x(a.t), y(a.value, shown[0].scale), x(b.t), y(b.value, shown[0].scale), '#f7f8fa');
  ctx.restore();
  ctx.fillStyle = '#f4f4f7';
  for (const { t } of markers) {
    if (t < start || t > end) continue;
    const px = x(t);
    rule(px, top, px, bottom, '#acb5bc88');
    ctx.fillRect(px, top, 8, 6);
  }
  return {
    x,
    left: t => 100 * x(t) / width + '%',
    y: v => y(v, shown[0].scale),
    time: px => start + (px - left) * (end - start) / span
  };
}
