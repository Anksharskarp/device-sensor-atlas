import { duration, nextTurn, sampleRate } from './motion.js';

export function connectRoll(slider, seek) {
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

  return (time, reading) => {
    slider.value = time;
    slider.setAttribute('aria-valuetext', time.toFixed(2) + ' seconds, ' + reading);
    previous.disabled = time === 0;
    next.disabled = time === duration;
    const index = current();
    const action = nextTurn(index) <= index ? 'First turning point' : 'Next turning point';
    if (label.textContent !== action) label.textContent = action;
  };
}
