import { components, projection } from './gyroscope.js';
import { pose } from './motion.js';

const get = id => document.getElementById(id);

export function explorer(canvas, motion, open, resume) {
  const dialog = get('explorer');
  const stage = canvas.parentElement;
  const assembly = get('assembly');
  const labels = assembly.querySelectorAll('button');
  const spread = get('spread');
  const orbit = get('orbit');
  const assemble = get('assemble');
  const detail = get('detail');
  let draw, t, drag, animation, selected, vertical;
  let focus = 0;

  function paint() {
    if (!dialog.open) return;
    vertical = assembly.clientWidth < assembly.clientHeight || assembly.clientWidth < 560;
    assembly.classList.toggle('vertical', vertical);
    assembly.classList.toggle('separated', selected === undefined && spread.valueAsNumber >= 95);
    get('spacing').textContent = spread.value + '%';
    get('degrees').textContent = orbit.value + '°';
    spread.setAttribute('aria-valuetext', spread.value + ' percent');
    orbit.setAttribute('aria-valuetext', orbit.value + ' degrees');
    assemble.querySelector('span').textContent = selected !== undefined ? 'All parts'
      : spread.valueAsNumber ? 'Reassemble' : 'Separate';
    draw(pose(t).angle, 0, t * Math.PI / 2, {
      spread: spread.valueAsNumber / 100, orbit: orbit.valueAsNumber * Math.PI / 180,
      vertical, selected, focus,
    });
  }

  function move(target, magnification = 0, done) {
    cancelAnimationFrame(animation);
    const from = spread.valueAsNumber;
    const initial = focus;
    const start = performance.now();
    function step(now) {
      const p = motion.matches ? 1 : Math.min(1, Math.max(0, (now - start) / 700));
      const eased = p * p * (3 - 2 * p);
      spread.value = from + (target - from) * eased;
      focus = initial + (magnification - initial) * eased;
      paint();
      if (p < 1) animation = requestAnimationFrame(step);
      else done?.();
    }
    step(start);
  }

  function select(index) {
    selected = index;
    const part = components[index];
    get('model-help').hidden = get('spread-control').hidden = !!part;
    detail.hidden = !part;
    if (part) {
      detail.querySelector('strong').textContent = part.name;
      detail.querySelector('p').textContent = part.detail;
      move(100, 1);
      assemble.focus({ preventScroll: !dialog.querySelector(':focus-visible') });
    }
  }

  get('explore').onclick = () => {
    ({ draw, t } = open());
    select();
    assembly.append(canvas);
    dialog.showModal();
    focus = spread.valueAsNumber = orbit.valueAsNumber = 0;
    move(100);
  };
  get('close-model').onclick = () => dialog.close();
  dialog.onclose = () => {
    cancelAnimationFrame(animation);
    drag = undefined;
    stage.append(canvas);
    resume();
  };
  labels.forEach((button, i) => { button.onclick = () => select(i); });
  assemble.onclick = () => {
    if (selected !== undefined) {
      const button = labels[selected];
      move(100, 0, () => {
        select();
        paint();
        button.focus();
      });
    } else {
      orbit.value = 0;
      move(spread.valueAsNumber ? 0 : 100);
    }
  };
  spread.oninput = () => {
    cancelAnimationFrame(animation);
    paint();
  };
  orbit.oninput = paint;
  canvas.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0 || !dialog.open) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY, angle: orbit.valueAsNumber };
  };
  canvas.onpointermove = event => {
    if (!drag || !canvas.hasPointerCapture(event.pointerId)) return;
    const angle = drag.angle + 360 * (event.clientX - drag.x) / canvas.clientWidth;
    orbit.value = angle - 360 * Math.floor((angle + 180) / 360);
    paint();
  };
  canvas.onpointerup = event => {
    if (!drag || !event.isPrimary || !assembly.classList.contains('separated')) return;
    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 5) return;
    const { left, top, width, height } = canvas.getBoundingClientRect();
    const parts = projection(width, height, { spread: spread.valueAsNumber / 100, vertical });
    const index = parts.findIndex(({ x, y, scale }, i) => {
      const dx = event.clientX - left - (1 + x) * width / 2;
      const dy = event.clientY - top - (1 - y) * height / 2;
      return Math.hypot(dx, dy) <= scale * components[i].radius;
    });
    if (index >= 0) select(index);
  };
  canvas.onlostpointercapture = () => { drag = undefined; };
  new ResizeObserver(paint).observe(assembly);
  return dialog;
}
