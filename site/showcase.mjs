import { signals, duration, sampleRate, valueAt } from './assets/motion.js';
import { transport, turnButton } from './roll.mjs';

function channel({ label, key, unit }, index) {
  const last = duration * sampleRate;
  const samples = Array.from({ length: last + 1 }, (_, i) => valueAt(key, i / sampleRate));
  const min = Math.min(...samples), max = Math.max(...samples);
  const points = samples.map((value, i) => (120 * i / last).toFixed(1) + ',' + (29 - (value - min) / (max - min) * 26).toFixed(1));
  return `<button type="button" data-signal="${key}" aria-pressed="${index === 0}">
    <span>${label}<small>${key.at(-1).toUpperCase()} · ${unit}</small></span>
    <svg aria-hidden="true" viewBox="0 0 120 32"><polyline points="${points.join(' ')}" fill="none"/>
    <circle cx="0" cy="${points[0].split(',')[1]}" r="3"/></svg>
  </button>`;
}

export function showcase() {
  return `<section class="showcase" aria-label="Pocket Lab">
    <div class="stage">
      <div class="intro">
        <h1>Phone<br>sensors</h1>
        <p>Follow one rotation through three sensors. Select a trace to inspect the simulated readings.</p>
        <div class="launch"><a href="#experiment">Explore instruments <span aria-hidden="true">↓</span></a>
          <a href="../docs/#run-pocket-lab">Run Pocket Lab <span aria-hidden="true">↗</span></a></div>
      </div>
      <figure class="device">
        <canvas width="720" height="610" aria-label="Model phone rolling about its long axis with a trace of the selected signal"></canvas>
        <label class="layers">Separate layers <input id="layers" type="range" min="0" max="1" value="0" step=".01" disabled></label>
        <noscript><img src="../assets/images/pendulum-rig.webp" alt="Suspended phone on a pendulum stand"></noscript>
      </figure>
    </div>
    <div class="telemetry">
      <input id="model-time" aria-label="Phone roll time" type="range" min="0" max="${duration}" step="${1 / sampleRate}" value="0" disabled>
      <div class="model-controls">
        ${transport('play-model', 'Play model')}
        <span><span id="model-clock">0.00 s</span><small id="model-reading"></small></span>
      </div>
      <div class="signals" role="group" aria-label="Select a sensor">${signals.map(channel).join('')}</div>
      ${turnButton}
      <a id="open-model" href="../workbench/inspect/?example=motion&amp;channel=${signals[0].key}">Inspect run <span aria-hidden="true">↗</span></a>
    </div>
  </section>`;
}
