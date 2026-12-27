import { demoFrequency, project } from './config.mjs';
import { icon } from './icons.mjs';
import { appLinks } from './offline.mjs';

const scenes = [
  ['Motion', 'Pocket Lab', 'Record motion and magnetic fields. Replay every sample.', 'Open workspace', 'workspace/'],
  ['Hardware', 'Connect a probe', 'Record over USB, Bluetooth UART or WebSocket.', 'Connect a sensor', 'workspace/?source=serial'],
  ['Analysis', 'Time a wave', 'Generate a signal and measure the time between crossings.', 'Try the generator', 'workspace/?source=generator'],
];

export function discover() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${project.name} · Pocket Lab</title>
<meta name="description" content="${project.description}">
${appLinks('./')}
<link rel="icon" href="./assets/mark.svg" type="image/svg+xml">
<link rel="stylesheet" href="./assets/palette.css"><link rel="stylesheet" href="./assets/tokens.css">
<link rel="stylesheet" href="./assets/discover.css">
</head>
<body>
<header>
  <a class="wordmark" href="./"><img src="./assets/mark.svg" width="33" height="33" alt="">${project.name}</a>
  <nav aria-label="Main"><a href="experiments/">Experiments</a><a href="docs/">Docs</a><a href="journal/">Journal</a>
    <a href="${project.repository}">GitHub ${icon('external')}</a></nav>
  <a class="enter" href="workspace/">Workspace ${icon('external')}</a>
</header>
<main id="journey">
  <div class="stage">
    <figure>
      <canvas data-frequency="${demoFrequency}" width="1440" height="1220" aria-label="A rotating phone records a simulated swing. Scroll to separate the sensor layers and inspect a voltage trace."></canvas>
      <noscript><img src="assets/images/pendulum-rig.webp" alt="A suspended phone on a pendulum stand"></noscript>
    </figure>
    <div class="copy">${scenes.map(([category, title, summary, action, url], i) => `
      <section ${i ? 'inert' : ''}>
        <${i ? 'h2' : 'h1'}>${title}</${i ? 'h2' : 'h1'}>
        <p>${summary}</p>
        <a class="launch" href="${url}">${action} ${icon('external')}</a>
      </section>`).join('')}
    </div>
    <div class="rail">
      <div class="steps" aria-label="Scenes">${scenes.map(([name], i) => `
        <button aria-pressed="${i === 0}"><span>0${i + 1}</span>${name}</button>`).join('')}</div>
      <div class="line"><div></div></div>
      <button class="next">Scroll ${icon('down')}</button>
      <button class="play" aria-label="Pause animation">${icon('play')}${icon('pause')}</button>
    </div>
  </div>
</main>
<footer>
  <a href="experiments/">Experiments</a><a href="docs/">SDK docs</a><a href="journal/">Journal</a>
  <a href="docs/privacy/">Privacy</a><a href="docs/support/">Support</a><a href="${project.repository}">GitHub ${icon('external')}</a>
  <span>© ${project.author}</span>
</footer>
<script type="module" src="./assets/discover.js"></script>
</body></html>`;
}
