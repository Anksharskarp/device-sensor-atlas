import { icon } from './icons.mjs';
import { heading, source } from './workbench.mjs';

function cursor(key) {
  const name = key.toUpperCase();
  const ticks = Array.from({ length: 41 }, (_, i) => {
    const height = i % 5 ? 5 : 11;
    return 'M' + i + ' ' + (12 - height / 2) + 'v' + height;
  });
  return `<div class="cursor-reading" data-cursor="${key}">
    <div><label for="cursor-${key}">Cursor ${name}</label><output for="cursor-${key}" id="label-${key}" aria-label="Cursor ${name}"></output></div>
    <div class="fine-control">
      <button aria-label="Previous sample for cursor ${name}">${icon('rewind')}</button>
      <div class="graduations">
        <svg viewBox="0 0 40 24" preserveAspectRatio="none" aria-hidden="true"><path d="${ticks.join('')}"/></svg>
        <input id="cursor-${key}" type="range" min="0" step="1">
      </div>
      <button aria-label="Next sample for cursor ${name}">${icon('forward')}</button>
    </div></div>`;
}

export function inspect() {
  return `<section class="section workbench">
    ${heading(true)}
    <aside class="sources">
    <nav class="examples" aria-label="Example recordings"><a href="?example=motion">Phone roll</a><a href="?example=power">Power cycle</a><a href="?example=gate">Light gate</a></nav>
    ${source('Recording', 'power.json')}
    <button class="button" id="restore">${icon('reset')} Restore example</button>
    <p>Session files stay in this browser.</p>
    </aside>
    <div class="analysis">
    <noscript>Enable JavaScript to inspect a recording.</noscript>
    <p role="status" id="inspection-status"></p>
    <section id="inspect-result" hidden aria-label="Selected interval">
      <dl class="comparison-metrics"><div><dt id="area-label">Integral</dt><dd id="area"></dd></div><div><dt>Time mean</dt><dd id="time-mean"></dd></div><div><dt>Coverage</dt><dd id="coverage"></dd></div></dl>
      <figure class="alignment"><figcaption><span id="scope-label"></span><button id="full-interval">${icon('fit')} Full interval</button></figcaption>
      <div class="trace-field"><svg id="single-trace" viewBox="0 0 800 180" preserveAspectRatio="none" aria-label="Channel trace with selected time interval" role="img">
        <path d="M0 45H800M0 90H800M0 135H800M200 0V180M400 0V180M600 0V180" class="graticule"/>
        <rect id="band" y="0" height="180"/><rect id="pulse" y="0" height="180"/><line id="gate-line" x1="0" x2="800"/><polyline fill="none"/>
      </svg><i data-marker="a"></i><i data-marker="b"></i></div>
      <div class="overlay-axis"><span id="first-time"></span><span>Source time</span><span id="last-time"></span></div>
      <div class="cursor-pair">${cursor('a')}${cursor('b')}</div></figure>
      <div class="interval-controls method"><p id="raw-stats"></p>
        <label>Interpolation<select id="interpolation"><option value="linear">Linear</option><option value="previous">Hold previous value</option></select></label></div>
      <fieldset id="gate"><legend>Timing gate</legend>
        <div class="interval-controls">
          <label><span>Level (<span data-unit></span>)</span><input type="number" step="any"></label>
          <label>Pulse<select><option value="high">High</option><option value="low">Low</option></select></label>
          <button class="button">Previous pulse</button><button class="button">Next pulse</button>
        </div>
        <output></output><p>Crossing times use linear interpolation between consecutive samples.</p>
      </fieldset>
      <button class="button" id="csv">Export channel CSV</button>
    </section>
    <section id="channel-overview" hidden>
      <h2>All channels</h2>
      <p>Choose a channel to inspect it. A and B show samples at the exact cursor times on the same clock and segment. A dash marks an unmatched reading.</p>
      <div tabindex="0" role="region" aria-label="Scroll channel readings">
        <table><thead><tr><th>Channel</th><th>Unit</th><th>Clock</th><th>Samples</th><th>A</th><th>B</th></tr></thead>
          <tbody></tbody></table>
      </div>
    </section></div></section>`;
}
