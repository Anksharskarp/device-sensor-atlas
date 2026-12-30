import { createSignalRun, signalShapes } from '@anksharskarp/sensor-atlas-core';
import { demoFrequency, project } from './config.mjs';
import { icon } from './icons.mjs';
import { appLinks } from './offline.mjs';
import { components } from './assets/gyroscope.js';
import { duration, signals, sampleRate, turns, valueAt } from './assets/motion.js';
import { transport, turnButton } from './roll.mjs';

const inputs = [
  ['serial', 'USB serial', 'Serial port'],
  ['bluetooth', 'Bluetooth', 'Nordic UART'],
  ['probe', 'WebSocket', 'Network probe'],
];

function recording() {
  const { key, unit } = signals[0];
  const values = Array.from({ length: duration * sampleRate + 1 }, (_, i) => valueAt(key, i / sampleRate));
  const peak = Math.max(...values);
  const points = values.map((v, i) => i + ',' + (26 - v / peak * 20).toFixed(2));
  return `<div class="playback">
    <button id="explore" aria-haspopup="dialog" hidden>${icon('cube')} Explore in 3D</button>
    ${transport('play', 'Play simulation')}
    <div class="reading"><span>Gyroscope · Model</span><div><span id="rate">${peak.toFixed(3)}</span> ${unit}</div></div>
    <label class="trace">
      <svg viewBox="0 0 ${values.length - 1} 52" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 26H${values.length-1}" stroke-dasharray="1 5"/>
        <path class="stops" d="${turns.map(i => 'M' + i + ' 0v52').join('')}"/>
        <polyline id="rotation" points="${points.join(' ')}"/>
        <clipPath id="played"><rect width="0" height="52"/></clipPath>
        <use href="#rotation" clip-path="url(#played)"/>
      </svg>
      <i></i><span id="timestamp" aria-hidden="true"></span>
      <input id="time" aria-label="Gyroscope playback time" type="range" min="0" max="${duration}" value="0" step="${1/sampleRate}" disabled>
    </label>
    ${turnButton}
    <a class="inspect" href="workbench/inspect/?example=motion&amp;channel=${key}">Inspect run ${icon('external')}</a>
  </div>`;
}

function explorer() {
  return `<dialog id="explorer" aria-labelledby="model-title" aria-describedby="model-help">
    <div class="model-heading">
      <h2 id="model-title">Mechanical gyroscope</h2>
      <button id="close-model" autofocus>Close ${icon('close')}</button>
    </div>
    <figure id="assembly">
      <figcaption>${components.map(({ name, center }) => `<button style="--center:${center * 100}%">${name}${icon('plus')}</button>`).join('')}</figcaption>
    </figure>
    <div class="model-controls">
      <p id="model-help">Drag to rotate<span>Three rings let the flywheel pivot inside the frame.</span></p>
      <div id="detail" role="status" hidden><strong></strong><p></p></div>
      <label id="spread-control">Separation <span id="spacing" aria-hidden="true"></span>
        <input id="spread" type="range" min="0" max="100" value="100"></label>
      <label>Rotation <span id="degrees" aria-hidden="true"></span>
        <input id="orbit" type="range" min="-180" max="180" value="0"></label>
      <button id="assemble">${icon('reset')} <span>Reassemble</span></button>
    </div>
  </dialog>`;
}

function generator() {
  const { voltage } = createSignalRun({ frequency: demoFrequency }).samples;
  return `<section id="generator">
    <div class="panel">
      <div class="setup">
        <p class="label">Simulation &nbsp; / &nbsp; ${1 / voltage[1].t} Hz</p>
        <h2>Signal<br>generator</h2>
        <div class="controls">
          <label>Waveform<select id="shape">${signalShapes.map(shape => `<option value="${shape}">${shape[0].toUpperCase() + shape.slice(1)}</option>`).join('')}</select></label>
          <label>Frequency <output id="hz" for="frequency">${demoFrequency} Hz</output>
            <input id="frequency" type="range" min="0.25" max="10" step="0.25" value="${demoFrequency}"></label>
        </div>
        <a class="action" id="generate" href="workspace/?source=generator">Record signal ${icon('external')}</a>
      </div>
      <figure class="wave">
        <canvas width="1240" height="980" aria-label="A generated voltage waveform and its period"></canvas>
        <figcaption><span>Period <b id="period">${(1 / demoFrequency).toFixed(3)} s</b></span><span>Amplitude <b>${Math.max(...voltage.map(sample => sample.value))} V</b></span></figcaption>
      </figure>
    </div>
  </section>`;
}

export function discover() {
  const brand = `<a class="wordmark" href="./"><img src="assets/mark.svg" alt="" width="33" height="33">${project.name}</a>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${project.name} · Pocket Lab</title>
<meta name="description" content="${project.description}">
${appLinks('./')}
<link rel="icon" href="assets/mark.svg" type="image/svg+xml">
<link rel="stylesheet" href="assets/palette.css"><link rel="stylesheet" href="assets/tokens.css">
<link rel="stylesheet" href="assets/discover.css">
<link rel="stylesheet" href="assets/roll.css">
</head>
<body>
<a class="skip" href="#journey">Skip to the lab</a>
<header>
  ${brand}
  <button id="menu" aria-expanded="false" aria-controls="navigation" hidden>Menu ${icon('plus')}</button>
  <nav id="navigation" aria-label="Main"><a href="experiments/">Experiments</a><a href="docs/">SDK docs</a>
    <a href="journal/">Journal</a><a href="${project.repository}">GitHub ${icon('external')}</a>
    <a class="enter" href="workspace/#library">Run library ${icon('external')}</a></nav>
</header>
<main id="journey">
  <div class="instrument">
    <div class="stage">
      <figure id="gimbal">
        <img src="assets/images/gyroscope.webp" alt="A machined gyroscope with a copper flywheel suspended in three gimbals">
        <canvas aria-hidden="true"></canvas>
      </figure>
    </div>
    <section class="hero">
      <div class="intro">
        <h1>Pocket Lab</h1>
        <p>Capture sensor data and compare experiments on your phone or in the browser.</p>
        <a class="action" href="workspace/">Open workspace ${icon('external')}</a>
        <a class="down" href="#hardware">Connect a probe <span aria-hidden="true">↓</span></a>
      </div>
      ${recording()}
    </section>
    <section id="hardware">
      <div class="connect">
        <p class="label">External sensors</p>
        <h2>Connect <br>a probe</h2>
        <div class="inputs">${inputs.map(([id, title, detail]) =>
          `<a href="workspace/?source=${id}">${title} <span>${detail}</span>${icon('external')}</a>`).join('')}</div>
        <a href="docs/probes/" class="guide">Probe setup and compatibility ${icon('external')}</a>
      </div>
    </section>
  </div>
  ${generator()}
</main>
${explorer()}
<footer>
  <div>${brand}<span>© ${project.author}</span></div>
  <div><a href="experiments/">Experiments</a><a href="workspace/#library">Run library</a><a href="docs/workspace/">Field guide</a></div>
  <div><a href="docs/integration/">Install SDK</a><a href="docs/design/">Design</a><a href="journal/">Journal</a><a href="${project.repository}">GitHub ${icon('external')}</a></div>
  <div><a href="docs/privacy/">Privacy</a><a href="docs/support/">Support</a><a href="#journey">Back to top ↑</a></div>
</footer>
<script type="module" src="assets/discover.js"></script>
</body></html>`;
}
