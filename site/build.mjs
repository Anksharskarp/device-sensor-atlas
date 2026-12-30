import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import { createPendulumRun } from '@anksharskarp/sensor-atlas-core';
import { instrument } from './pendulum.mjs';
import { instrumentColors } from "../packages/react-native/src/tokens.ts";
import { project } from './config.mjs';
import { buildGuides } from './guides.mjs';
import { exampleLengths, modelRun, workbench } from './workbench.mjs';
import { powerExample } from '../apps/pocket-lab/src/instruments/power.ts';
import { inspect } from './inspect.mjs';
import { motionRun } from '../apps/pocket-lab/src/motionRun.js';
import { gateModel } from './assets/gate-model.js';
import { discover } from './discover.mjs';
import { studio } from './studio.mjs';
import { home } from './home.mjs';
import { page } from './layout.mjs';
import { buildOffline } from './offline.mjs';
import { journal, postDate, posts } from './posts/index.mjs';

const site = dirname(fileURLToPath(import.meta.url));
const output = resolve(site, 'dist');

async function render(route, content) {
  const directory = resolve(output, route);
  await mkdir(directory, { recursive: true });
  await writeFile(resolve(directory, 'index.html'), page(content));
}

await rm(output, { recursive: true, force: true });
await cp(resolve(site, 'assets'), resolve(output, 'assets'), { recursive: true });
await cp(resolve(site, '../apps/pocket-lab/src/instruments/motion.js'), resolve(output, 'assets/motion.js'));
const colorRules = Object.entries(instrumentColors).map(([key, value]) => `  --atlas-${key}: ${value};`);
await writeFile(resolve(output, 'assets', 'palette.css'), [':root {', ...colorRules, '}', ''].join('\n'));
await writeFile(resolve(output, 'index.html'), discover());
await render('workspace', { title: 'Workspace', current: 'Workspace', root: '../', body: studio(), styles: ['studio.css'], scripts: ['studio.js', 'offline.js'] });
await render('experiments', { title: 'Experiments', current: 'Experiments', root: '../', body: home(), styles: ['apparatus.css', 'showcase.css', 'roll.css'], scripts: ['showcase.js', 'apparatus.js', 'bench.js'] });

await render('experiments/ten-swings', {
  title: 'Time ten swings', root: '../../', scripts: ['cursors.js'],
  body: `<section class="section exercise"><p class="eyebrow">Pendulum / Cursor exercise</p>
    <h1>Time ten swings</h1><p class="lead">Place A on the first positive peak and B on the last. Divide the elapsed time by the number of full cycles between them.</p></section>
    ${instrument(createPendulumRun())}<p class="exercise-link"><a href="../../docs/pendulum/">Pendulum experiment guide</a></p>`,
});

await cp(resolve(site, '../packages/core/dist'), resolve(output, 'assets/core'), {
  recursive: true, filter: path => !path.endsWith('.d.ts'),
});
await render('workbench', { title: 'Compare recordings', current: 'Workbench', styles: ['workbench.css'], root: '../', body: workbench(), scripts: ['compare.js'] });
for (const [index, length] of exampleLengths.entries()) {
  await writeFile(resolve(output, 'workbench', 'model-' + index + '.json'), JSON.stringify(modelRun(length)));
}

await render('workbench/inspect', { title: 'Inspect a recording', current: 'Workbench', styles: ['workbench.css', 'lens.css'], root: '../../', body: inspect(), scripts: ['inspect.js'] });
await writeFile(resolve(output, 'workbench/inspect/power.json'), JSON.stringify(powerExample()));
await writeFile(resolve(output, 'workbench/inspect/gate.json'), JSON.stringify(gateModel()));

await writeFile(resolve(output, 'workbench/inspect/motion.json'), JSON.stringify(motionRun()));

await render('journal', {
  title: 'Development journal', current: 'Journal', root: '../',
  body: journal(),
});

for (const [i, post] of posts.entries()) {
  const next = posts[i + 1];
  const source = await readFile(resolve(site, 'posts', post.slug + '.md'), 'utf8');
  await render('journal/' + post.slug, {
    ...post, current: 'Journal', root: '../../',
    body: `<article class="section article"><header class="article-heading"><p class="eyebrow"><a href="../">Journal</a></p>
<h1>${post.title}</h1><p class="lead">${post.description}</p>
<p class="eyebrow">${project.author} · <time datetime="${post.date}">${postDate(post.date)}</time></p></header>
<div class="prose">${marked.parse(source)}</div><nav class="article-tail" aria-label="Journal entries"><a href="../">All entries</a>
${next ? `<a href="../${next.slug}/">${next.title} →</a>` : ''}</nav></article>`,
  });
}

await buildGuides(resolve(site, '..'), render);
await cp(resolve(site, '../docs/images'), resolve(output, 'docs/images'), { recursive: true });
await buildOffline(output);
