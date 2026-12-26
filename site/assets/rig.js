const rad = Math.PI / 180;

// Reflect the studio lights on a brass sphere once. Only the suspension moves during replay.
function brass() {
  const sphere = document.createElement('canvas');
  const size = sphere.width = sphere.height = 192;
  const ctx = sphere.getContext('2d');
  const pixels = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const x = (i % size + .5) * 2 / size - 1;
    const y = (Math.floor(i / size) + .5) * 2 / size - 1;
    if (x * x + y * y >= 1) continue;
    const z = Math.sqrt(1 - x * x - y * y);
    const u = 2 * x * z, v = 2 * y * z;
    const light = Math.exp(-((u + .48) ** 2 * 7 + (v + .69) ** 2 * 6));
    const strip = Math.exp(-((u - .84) ** 2 * 95 + (v + .26) ** 2 * 4));
    const floor = Math.exp(-((v - .84) ** 2 * 24 + (u - .2) ** 2 * 2));
    const tone = .2 + .36 * (z - y) + .64 * light + strip + .46 * floor + .68 * (1 - z) ** 3;
    const shine = 180 * light ** 5 + 115 * strip ** 4;
    pixels.data.set([244 * tone + shine, 155 * tone + shine, 54 * tone + shine, 255], i * 4);
  }
  ctx.putImageData(pixels, 0, 0);
  return sphere;
}

const weight = brass();
export function drawRig(canvas, angle, { degrees, length }) {
  const ctx = canvas.getContext('2d');
  const radius = 108 + length * 72;
  const scale = radius + 32;
  const gold = '#ffba56', ash = '#a2aab4';
  ctx.setTransform(2, 0, 0, 2, 400, 56);
  ctx.clearRect(-200, -28, 400, 280);
  function line(x, y, x2, y2, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function arc(r, start, end, color, width = 1) {
    ctx.beginPath();
    ctx.arc(0, 0, r, (90 - end) * rad, (90 - start) * rad);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function disk(x, y, r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function label(text, x, y, color = ash) {
    ctx.font = '12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }
  for (let x = -190; x <= 190; x += 19) {
    for (let y = 0; y < 245; y += 19) disk(x, y, .75, '#34373e');
  }
  ctx.setLineDash([4, 5]);
  line(0, 0, 0, radius + 25, '#777c85');
  for (const a of [-degrees, degrees]) line(0, 0, radius * Math.sin(a * rad), radius * Math.cos(a * rad), '#51555c');
  arc(radius, -degrees, degrees, '#ad8146');
  ctx.setLineDash([]);
  arc(scale, -48, 48, '#545961');
  for (let a = -48; a <= 48; a++) {
    const x = Math.sin(a * rad), y = Math.cos(a * rad);
    const inner = scale - (a % 15 === 0 ? 11 : a % 5 === 0 ? 7 : 3);
    line(inner * x, inner * y, scale * x, scale * y, a % 5 ? '#565b62' : '#959ca7');
    if (a % 15 === 0) label(a + '°', (scale + 16) * x, (scale + 16) * y + 4);
  }
  arc(scale, Math.min(angle, 0), Math.max(angle, 0), gold, 2);
  arc(68, Math.min(angle, 0), Math.max(angle, 0), gold);
  label(angle.toFixed(1) + '°', 112, 58, gold);
  line(85, 54, 68 * Math.sin(angle * rad), 68 * Math.cos(angle * rad), '#966e39');
  const x = -184;
  line(x, 0, x, radius, '#737a83');
  for (const y of [0, radius]) line(x - 5, y, x + 5, y, ash);
  ctx.fillStyle = '#15171a';
  ctx.fillRect(x - 12, radius / 2 - 12, 55, 23);
  label(length.toFixed(2) + ' m', x + 13, radius / 2 + 4);

  ctx.save();
  ctx.rotate(-angle * rad);
  for (const [i, color] of ['#484b50', '#c6cad2', '#f8fbff', '#868b94'].entries()) {
    line(i - 1.5, 0, i - 1.5, radius - 21, color);
  }
  for (let j = 0; j < 10; j++) {
    line(j - 5, radius - 29, j - 5, radius - 18, ['#48423c', '#a67630', '#f4b457', '#ffdf9e', '#eeae54', '#ae692d', '#653710', '#483122', '#ac7532', '#ebae58'][j]);
  }
  ctx.drawImage(weight, -22, radius - 22, 44, 44);
  line(0, scale - 7, 0, scale + 5, gold, 2);
  ctx.restore();
  for (const [r, color] of [[15,'#08090b'],[14,'#949ba3'],[13,'#424752'],[10,'#1c1e23'],[7,'#82878d'],[6,'#c7cbd2'],[4,'#555960']]) disk(0, 0, r, color);
  arc(13, 95, 237, '#e1e5e9', 1.5);
  line(-2, 2, 2, -2, '#181a1c', 2);
}
