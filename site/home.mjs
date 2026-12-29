import { powerExample } from '../apps/pocket-lab/src/instruments/power.ts';
import { gateModel } from './assets/gate-model.js';
import { showcase } from './showcase.mjs';
import { apparatus } from './apparatus.mjs';
import { postList, posts } from './posts/index.mjs';

function tiltBench() {
  return `<figure class="mini-bench"><figcaption>Static tilt model <span>Accelerometer</span></figcaption>
    <div class="bench-result"><output id="tilt-result">30.0</output><small>°</small></div>
    <svg class="slope" viewBox="0 0 360 140" role="img" aria-label="Angle of a phone relative to a level surface">
      <path class="datum" d="M20 113H340"/><g id="tilted-phone" transform="rotate(-30 55 113)">
      <path class="track" d="M55 113h235"/><rect x="103" y="97" width="112" height="15" rx="6" class="phone-edge"/>
      </g><circle cx="55" cy="113" r="4" class="bearing"/></svg>
    <label class="bench-slider">Surface angle <input id="slope-angle" disabled type="range" min="0" max="70" value="30" step="1"></label>
  </figure>`;
}

function powerBench() {
  const samples = powerExample().samples.load;
  const points = samples.map(s => (s.t * 3) + ',' + (115 - s.value * 1.5)).join(' ');
  return `<figure class="mini-bench"><figcaption>Load cycle model <span>Wattmeter</span></figcaption>
    <div class="bench-result"><output id="energy-result">1.250</output> <small>Wh</small></div>
    <svg id="energy-graph" viewBox="0 0 360 130" preserveAspectRatio="none" role="img" aria-label="Model power draw over a two-minute load cycle">
      <path class="datum" d="M0 115H360 M0 25H360"/><path id="energy-fill" />
      <polyline points="${points}" id="load-trace" class="track" fill="none"/><line id="energy-cursor" y1="8" y2="115" /></svg>
    <div class="mini-scale"><span>0 s</span><span>60 W peak</span><span>120 s</span></div>
    <label class="bench-slider">Integrate through <output id="end-label">120 s</output><input id="energy-end" disabled type="range" min="1" max="120" value="120" step="1"></label>
  <script type="application/json" id="load-data">${JSON.stringify(samples)}</script></figure>`;
}

function gateBench() {
  const vertices = gateModel().samples.light.map(s => (s.t - 10) * 36 + ',' + (115 - s.value * 25));
  return `<figure class="mini-bench"><figcaption>First high pulse <span>Light gate model</span></figcaption>
    <div class="bench-result"><output id="pulse-width">4.00</output> <small>s</small></div>
    <svg class="gate-plot" viewBox="0 0 360 130" preserveAspectRatio="none" role="img" aria-label="Voltage with the first complete pulse highlighted">
      <path class="datum" d="M0 15H360 M0 115H360"/>
      <rect id="gate-band" x="36" width="144" y="5" height="120"/>
      <polyline class="track" points="${vertices.join(' ')}"/>
      <path id="gate-threshold" class="datum" d="M0 65H360"/>
    </svg>
    <div class="mini-scale"><span>10 s</span><span>4 V peak</span><span>20 s</span></div>
    <label class="bench-slider">Gate level <output id="level-label">2.0 V</output>
      <input id="gate-level" disabled type="range" min="0.1" max="3.9" value="2" step="0.1"></label>
  </figure>`;
}

const experiments = [
  {
    id: 'pendulum', name: 'Pendulum', title: 'Time a swing',
    description: 'Lengthen the suspension and watch the peaks move apart. Compare the 40 cm and 80 cm recordings to measure the change in period.',
    href: '../workbench/', link: 'Compare recordings', guide: 'pendulum', figure: apparatus,
  },
  {
    id: 'tilt', name: 'Static tilt', title: 'Measure a slope',
    description: 'Rest the phone on a level surface, then on the incline. Pocket Lab averages each set of accelerometer readings and finds the angle between the two gravity vectors.',
    href: '../docs/tilt/', link: 'Set a reference', figure: tiltBench,
  },
  {
    id: 'power', name: 'Power meter', title: 'Track energy use',
    description: 'A 60 W load runs for one minute at full power. Move the cursor to see how much energy the ramps add to that first watt-hour.',
    href: '../workbench/inspect/?example=power', link: 'Inspect full run', guide: 'power', figure: powerBench,
  },
  {
    id: 'gate', name: 'Timing gate', title: 'Time a passing object',
    description: 'Raise the voltage threshold to narrow the first pulse. Open the recording to find the entry and exit times for both passes.',
    href: '../workbench/inspect/?example=gate', link: 'Inspect both pulses', guide: 'sensor-hub', figure: gateBench,
  },
];

export function home() {
  const links = experiments.map(e => `<a id="tab-${e.id}" href="#${e.id}" data-instrument="${e.id}">${e.name}</a>`).join('');
  const panels = experiments.map(e => `<section class="experiment-sheet" id="${e.id}" aria-labelledby="tab-${e.id}">
  <div class="sheet-copy"><h3>${e.title}</h3><p>${e.description}</p><div class="sheet-links"><a href="${e.href}">${e.link} ↗</a>
    ${e.guide ? `<a href="../docs/${e.guide}/">Field guide</a>` : '<a id="save-tilt" hidden>Save model JSON</a>'}</div></div>${e.figure()}</section>`).join('');
  return `${showcase()}
  <section class="section instrument-library" id="experiment"><div class="section-title"><h2>Instrument bench</h2>
    <nav class="instrument-tabs" aria-label="Choose an experiment">${links}</nav></div>${panels}
  </section>
  <section class="section embed"><div><p class="eyebrow">React Native SDK</p><h2>Build your own instrument</h2>
    <p>Feed a sensor callback into the panel. Your report receives the original samples between the cursors, even when a long trace fills the screen.</p>
    <a href="../docs/custom-instruments/">Build a flow meter ↗</a></div>
    <figure class="code-window"><figcaption>FlowMeter.tsx</figcaption><pre><code>&lt;InstrumentPanel
  instrument={lab}
  runName=<span class="literal">"Pump test"</span>
  analysis={VolumeReport}
  threshold
/&gt;</code></pre></figure></section>
  <section class="section journal"><header class="section-title"><h2>Development journal</h2><a href="../journal/">All entries</a></header>${postList('../journal/', posts.slice(0, 3))}</section>`;
}
