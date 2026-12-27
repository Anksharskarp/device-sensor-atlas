import { icon } from './icons.mjs';
import { pendulumDefaults as defaults } from '@anksharskarp/sensor-atlas-core';
import { acquireForm } from './acquire.mjs';

function tool(id, name, label) {
  return `<button id="${id}" class="tool" title="${label}" aria-label="${label}">${icon(name)}</button>`;
}

function dialog(id, title, body) {
  return `<dialog id="${id}" aria-labelledby="${id}-title">
    <div class="row"><h2 id="${id}-title">${title}</h2>${tool('close-' + id, 'close', 'Close')}</div>
    ${body}</dialog>`;
}

function apparatus() {
  const controls = [
    ['length', 'Length', 0.25, 1.2, 0.05],
    ['degrees', 'Release angle', 5, 45, 1],
    ['damping', 'Damping', 0, 0.5, 0.01],
  ];
  return `<aside id="rig">
    <div class="row pane-title"><h2>${icon('cube')}Simulation</h2><div class="actions"><button id="toggle-settings" aria-expanded="false" aria-controls="settings">Settings ${icon('down')}</button>${tool('reset-rig','reset','Reset simulation')}</div></div>
    <canvas id="bob" width="800" height="560" role="img" aria-label="Pendulum position at the playback time"></canvas>
    <div id="settings">${controls.map(([key, label, min, max, step]) => `
      <label for="${key}">${label}<output for="${key}" aria-hidden="true"></output><input id="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${defaults[key]}"></label>`).join('')}
    </div></aside>
    <aside id="sensors" hidden>
      <div class="pane-title row"><h2>${icon('sensor')}Channels</h2></div>
      <div id="sensor-list"></div>
      <label>Second trace<select id="second"></select></label>
    </aside>`;
}

function scope() {
  return `<section id="monitor" aria-label="Recording">
    <div class="row views">
      <div class="switch" role="group" aria-label="Display">${[['graph','Graph'],['table','Data table'],['compare','Compare'],['notes','Notes']].map(([id,name]) =>
        `<button data-view="${id}" aria-pressed="${id === 'graph'}">${icon(id)}${name}</button>`).join('')}</div>
      <div id="plot-tools">${tool('zoom','zoom','Zoom to cursor selection')}${tool('fit','fit','Show full run')}${tool('expand','expand','Expand graph')}</div>
    </div>
    <div id="graph">
      <div id="legend"></div>
      <div id="plot"><canvas aria-label="Channel values against source time in seconds" role="img"></canvas>
        <div id="playhead" hidden></div>
        ${['A','B'].map(id => `<label class="handle" id="handle-${id}"><span>${id}</span>
          <input type="range" min="0" step="1" id="cursor-${id}" aria-label="Cursor ${id}"></label>`).join('')}
      </div>
      <div class="transport">
        ${tool('rewind','rewind','Return to start')}
        <button id="play" aria-label="Play"><span>${icon('play')}</span><span hidden>${icon('pause')}</span></button>
        <output id="time" for="seek"></output>
        <input id="seek" aria-label="Playback time" type="range" min="0" step="1">
        <span id="end-time"></span>
        <select id="speed" aria-label="Playback speed">${[0.25,0.5,1,2,5].map(n => `<option value="${n}"${n === 1 ? ' selected' : ''}>${n}×</option>`).join('')}</select>
      </div>
    </div>
    <div id="table" class="inside" hidden>
      <div class="scroll" tabindex="0" role="region" aria-label="Acquired samples"><table><thead></thead><tbody></tbody></table></div>
      <div class="row"><button id="prev">Previous</button><span id="range"></span><button id="next">Next</button></div>
    </div>
    <div id="notes" class="inside" hidden>
      <label>Experiment notes<textarea id="memo" rows="5" maxlength="20000"></textarea></label>
      <form id="add-marker" class="actions"><label>Mark sample<select id="at"></select></label>
        <label>Label<input id="mark-name" required maxlength="80"></label><button>${icon('marker')}Add marker</button></form>
      <ul id="markers"></ul><p>Save the run to keep notes and markers in this browser.</p>
    </div>
    <div id="compare" class="inside" hidden>
      <p>Overlay another run on the graph. Choose the same quantity, unit and clock, then align the starts or a pair of markers.</p>
      <div class="fields">
        <label>Saved run<select id="trial"></select></label><label>Channel<select id="other-channel"></select></label>
        <label>Segment<select id="other-segment"></select></label>
        <label>This run<select id="ref-origin"></select></label><label>Saved run origin<select id="trial-origin"></select></label>
      </div>
      <p id="compare-msg" role="status"></p>
      <div class="actions"><button id="remove-overlay">Clear overlay</button><button id="overlay-run" class="primary">Show overlay</button></div>
      <a href="../workbench/">Compare periods at rising crossings ${icon('external')}</a>
    </div>
  </section>`;
}

function analysis() {
  return `<section class="analysis">
    <div class="row"><h2>${icon('cursor')}Measurements</h2>
      <div class="actions"><select aria-label="Analysis channel" id="channel"></select><select aria-label="Segment" id="segment"></select>
      <select id="report" aria-label="Analysis method"><option>Summary</option><option>Statistics</option><option>Linear fit</option><option>Integral</option><option>Timing gate</option></select>
      <button id="full">Full interval</button></div></div>
    <div id="gate-settings" class="actions" hidden>
      <label>Level <input id="threshold" type="number" step="any"></label><label>Pulse <select id="polarity"><option>High</option><option>Low</option></select></label></div>
    <dl id="results"></dl><p id="method"></p>
  </section>`;
}

export function studio() {
  return `<noscript>Enable JavaScript to use the workspace, or <a href="../docs/">read the guides</a>.</noscript>
  <div class="row title-row">
    <div><h1><button id="choose" aria-haspopup="dialog"><span id="title">Pendulum motion</span>${icon('down')}</button></h1><p id="metadata"></p></div>
    <div class="actions">
      <button id="import">${icon('import')}Import</button><input id="file" type="file" accept="application/json,.json" hidden>
      <button id="save">${icon('save')}Save run</button>
      <button id="export">${icon('export')}Export</button>
      <button class="primary" id="new">${icon('plus')}New experiment</button>
      <button class="primary" id="stop" hidden>${icon('stop')}Stop</button>
    </div>
  </div>
  <p role="status" id="status"></p>
  <div class="console">${apparatus()}${scope()}</div>${analysis()}<div id="print-notes"></div>
  ${dialog('models','New experiment', `<button id="collect" class="primary">${icon('sensor')}Collect or enter data</button>
    <p>Phone motion, USB, Bluetooth UART, WebSocket or manual entry.</p>
    <h3>Simulations</h3><div class="model-list">${[
      ['swing','Pendulum motion','Adjustable length, angle and damping'],
      ['generator','Signal generator','Sine, triangle and square waves'],
      ['motion','Phone roll','Acceleration, rotation and magnetic field'],
      ['power','Load cycle','Power and energy'],
      ['gate','Light gate','Pulse duration and threshold'],
      ['timer','Ten swings','Gyroscope and period'],
    ].map(([key,title,description]) => `<button data-model="${key}"><b>${title}</b><span>${description}</span></button>`).join('')}</div>`)}
  <dialog id="capture-dialog" aria-labelledby="capture-title">${acquireForm()}</dialog>
  ${dialog('library','Run library', `<label>Search this browser<input type="search" id="search" placeholder="Name, experiment or notes"></label>
    <div id="saved"></div><p>Export the readings before clearing site data. Notes and markers stay in this browser.</p>`)}
  ${dialog('store','Save run', `<form id="save-form"><label>Run name<input id="name" required maxlength="150"></label>
    <label>Experiment group<input id="group" list="groups" maxlength="100"></label><datalist id="groups"></datalist>
    <p>Save the original readings, cursor selection, notes and markers in this browser.</p>
    <p id="save-error" role="alert"></p>
    <div class="actions"><button value="save" class="primary">Save run</button><button value="copy" id="copy">Save as copy</button></div></form>`)}
  ${dialog('downloads','Export readings', `<p>Session JSON preserves every channel. CSV includes the selected channel across all segments. Both use original source times.</p>
    <div class="actions"><button id="print">Print report</button><button id="csv-export">Channel CSV</button><button id="json-export" class="primary">Session JSON</button></div>`)}`;
}
