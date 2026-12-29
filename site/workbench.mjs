import { icon } from './icons.mjs';
import { bench, pendulum } from './assets/apparatus.js';

export function modelRun(length) {
  const rate = 50;
  const duration = 16;
  const rotation = Array.from({length: duration * rate + 1}, (_, index) => {
    const t = index / rate;
    return { t, value: pendulum(length, t).velocity, segment: 0 };
  });
  return {
    version: 1, name: Math.round(length * 100) + ' cm pendulum model',
    channels: { rotation: { quantity: 'angularVelocity', unit: 'rad/s', clock: 'model', axis: 'z' } },
    samples: { rotation },
  };
}

export const exampleLengths = [bench.lengths[0], bench.lengths.at(-1)];

export function source(label, example) {
  return `<fieldset class="run-source" data-source><legend>${label}</legend>
    <p data-name></p>
    <div class="source-inputs">
      <label>Channel <select data-channel></select></label>
      <label>Segment <select data-segment></select></label>
    </div>
    <label class="file-label">${icon('import')} Open session JSON <input type="file" accept=".json,application/json" data-file></label>
    <a href="${example}" download>Download example JSON ${icon('down')}</a>
    <p data-error role="alert"></p>
  </fieldset>`;
}

export function heading(inspect) {
  const root = inspect ? '../' : './';
  return `<header class="section-title">
      <h1>${inspect ? 'Inspect a recording' : 'Compare recordings'}</h1>
      <nav class="work-modes" aria-label="Workbench modes">
        <a href="${root}inspect/"${inspect ? ' aria-current="page"' : ''}>${icon('graph')} Inspect</a>
        <a href="${root}"${inspect ? '' : ' aria-current="page"'}>${icon('compare')} Compare periods</a>
      </nav>
    </header>`;
}

export function workbench() {
  return `<section class="section workbench">
    ${heading(false)}
    <noscript>Enable JavaScript to compare the recordings.</noscript>
    <aside class="sources">
      ${source('Reference', 'model-0.json')}${source('Trial', 'model-1.json')}
      <button class="button" id="reset-models">${icon('reset')} Restore examples</button>
      <p>Session files stay in this browser.</p>
    </aside>
    <div class="analysis">
    <p role="status" id="comparison-status"></p>
    <section id="comparison" hidden aria-label="Comparison results">
      <dl class="comparison-metrics"><div><dt>Reference period</dt><dd id="reference-period"></dd></div><div><dt>Trial period</dt><dd id="trial-period"></dd></div><div><dt>Period change</dt><dd id="period-change"></dd></div></dl>
      <figure class="alignment"><figcaption id="overlay-legend"></figcaption>
      <svg id="overlay" viewBox="0 0 800 180" preserveAspectRatio="none" role="img" aria-label="Reference and trial aligned at their first rising crossing">
        <line x1="0" x2="800" id="zero-line" stroke="currentColor" opacity=".25"/>
        <polyline data-line="0"/><polyline data-line="1" stroke-dasharray="7 4"/>
      </svg><div class="overlay-axis"><span>0 s</span><span>Time since crossing</span><span id="overlay-end"></span></div></figure>
      <table><caption>Source measurements</caption><thead><tr><th>Run</th><th>Cycles</th><th>First crossing</th><th>Cycle range</th></tr></thead><tbody id="period-details"></tbody></table>
    </section>
    <p class="bench-method"><a href="../docs/pendulum/">How the SDK measures a period</a></p>
    </div>
  </section>`;
}
