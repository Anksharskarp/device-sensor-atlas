import { demoFrequency } from './config.mjs';
import { signalShapes } from '@anksharskarp/sensor-atlas-core';
import { historySize, motionChannels } from './assets/acquire.js';

export function acquireForm() {
  const axes = Object.entries(motionChannels).map(([key, { unit }]) =>
    `<option value="${key}">${key} (${unit})</option>`).join('');
  return `<form autocomplete="off">
    <h2 id="capture-title">New recording</h2>
    <div class="fields">
      <label>Source<select name="source">
        <option value="motion">Device motion</option>
        <option value="serial">USB serial</option>
        <option value="bluetooth">Bluetooth UART</option>
        <option value="probe">WebSocket probe</option>
        <option value="generator">Signal generator</option>
        <option value="manual">Manual entry</option>
      </select></label>
      <label>Run name<input name="runName" maxlength="120"></label>
    </div>
    <div class="fields" data-show="generator">
      <label>Waveform<select name="shape">${signalShapes.map(shape => `<option>${shape}</option>`).join('')}</select></label>
      <label>Frequency (Hz)<input name="frequency" type="number" min="0.25" max="10" step="any" value="${demoFrequency}" required></label>
      <label>Peak amplitude (V)<input name="amplitude" type="number" min="0.001" step="any" value="2" required></label>
      <label>Offset (V)<input name="offset" type="number" step="any" value="0" required></label>
    </div>
    <p data-show="generator">Simulated voltage · 200 Hz · 12 s</p>
    <p data-show="motion">Records acceleration with gravity (m/s²) and rotation (°/s) where available. Times follow the browser’s motion events.</p>
    <label data-show="serial">Baud rate<select name="baud">
      ${[9600, 19200, 38400, 57600, 115200, 230400].map(rate => `<option${rate === 115200 ? ' selected' : ''}>${rate}</option>`).join('')}
    </select></label>
    <p data-show="bluetooth">Choose a device advertising the Nordic UART Service.</p>
    <p data-show="uart">Send <code>time_s,value</code> pairs, one per line. <a href="../docs/probes/" target="_blank" rel="noopener">Probe setup</a></p>
    <label data-show="probe">WebSocket address<input type="url" name="address" required></label>
    <p data-show="probe">Send a JSON reading such as <code>{"t":1,"value":4}</code> or an array of readings. Use seconds for time.</p>
    <div class="fields" data-show="scalar">
      <label>Quantity<input name="quantity" required pattern=".*\\S.*" maxlength="64"></label>
      <label>Unit<input name="unit" required pattern=".*\\S.*" maxlength="32"></label>
    </div>
    <label data-show="hardware">Source clock<input name="clock" required pattern=".*\\S.*" maxlength="64"></label>
    <label data-show="manual">Time (s), value
      <textarea name="readings" required rows="6" spellcheck="false" aria-describedby="entry-hint"></textarea>
    </label>
    <p data-show="manual" id="entry-hint">Enter one pair per line, separated by a comma or tab. You can also paste a Sensor Atlas channel CSV with its header.</p>
    <div class="fields" data-show="live">
      <label>Start<select name="edge">
        <option value="">Immediately</option>
        <option value="rising">Rising threshold</option>
        <option value="falling">Falling threshold</option>
      </select></label>
      <label>Duration (s)<input name="duration" type="number" min="0.01" max="2147483" step="any" placeholder="Until stopped"></label>
    </div>
    <label data-show="axis">Trigger channel<select name="axis">${axes}</select></label>
    <div class="fields" data-show="trigger">
      <label><span data-level>Level</span><input name="level" type="number" step="any" required></label>
      <label>Pre-trigger samples<input name="history" type="number" min="0" max="${historySize}" value="128" required></label>
    </div>
    <p data-show="live">Keep this tab visible. Switching away ends the recording.</p>
    <p role="alert"></p>
    <div class="actions"><button type="button">Cancel</button><button type="submit" class="primary">Start recording</button></div>
  </form>`;
}
