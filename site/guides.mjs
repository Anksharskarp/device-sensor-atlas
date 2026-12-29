import { readdir, readFile } from 'node:fs/promises';
import { statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { Marked } from 'marked';
import { project } from './config.mjs';

function guideLink(from, to) {
  const path = relative(from, to);
  return path ? path + '/' : './';
}

function guideIndex(guides, current) {
  const groups = [
    ['The lab', ['docs', 'docs/workspace', 'docs/probes', 'docs/design']],
    ['Experiments', ['docs/pendulum', 'docs/sensor-hub', 'docs/power', 'docs/tilt']],
    ['Developers', ['docs/integration', 'docs/sessions', 'docs/custom-instruments', 'docs/contributing', 'docs/roadmap']],
    ['Distribution', ['docs/pocket-lab-distribution', 'docs/releases', 'docs/support', 'docs/privacy']],
  ];
  const remaining = new Map(guides.map(entry => [entry.route, entry]));
  const sections = groups.map(([title, routes]) => {
    const links = routes.map(route => {
      const entry = remaining.get(route);
      if (!entry) throw new Error('Missing guide ' + route);
      remaining.delete(route);
      return entry;
    });
    return [title, links];
  });
  if (remaining.size) sections.push(['More guides', [...remaining.values()]]);
  return sections.map(([title, links]) => {
    const items = links.map(entry => {
      const active = entry === current ? ' aria-current="page"' : '';
      const terms = [...entry.markdown.matchAll(/^#{1,3} (.+)$/gm)].map(match => match[1])
        .join(' ').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ');
      return `<a href="${guideLink(current.route, entry.route)}" data-terms="${terms}"${active}>${entry.title}</a>`;
    });
    return `<section><h2>${title}</h2>${items.join('')}</section>`;
  }).join('');
}

export async function buildGuides(repo, render) {
  const files = await readdir(resolve(repo, 'docs'), { recursive: true });
  const rootGuides = new Map([['README.md', 'docs'], ['CONTRIBUTING.md', 'docs/contributing']]);
  const sources = [...rootGuides.keys(), ...files.filter(file => file.endsWith('.md')).sort().map(file => join('docs', file))];
  const guides = await Promise.all(sources.map(async file => {
    const markdown = await readFile(join(repo, file), 'utf8');
    const heading = markdown.match(/^# (.+)$/m)?.[1];
    if (!heading) throw new Error(`Missing page title in ${file}`);
    const overview = file === 'README.md';
    return { file, markdown, title: overview ? 'Overview' : heading, route: rootGuides.get(file) ?? file.slice(0, -3) };
  }));
  const byFile = new Map(guides.map(guide => [guide.file, guide]));

  for (const guide of guides) {
    const root = '../'.repeat(guide.route.split('/').length);
    const counts = new Map();
    const parser = new Marked({
      walkTokens(token) {
        if (token.type !== 'link' && token.type !== 'image') return;
        if (/^(?:[a-z][\w+.-]*:|#|\/\/)/i.test(token.href)) return;
        const [, path, suffix] = /^([^?#]*)(.*)$/.exec(token.href);
        const file = relative(repo, resolve(repo, dirname(guide.file), path));
        const target = byFile.get(file);
        if (target) {
          token.href = guideLink(guide.route, target.route) + suffix;
          return;
        }
        const entry = statSync(join(repo, file), { throwIfNoEntry: false });
        if (!entry) throw new Error(`Missing target in ${guide.file}: ${token.href}`);
        if (token.type === 'image') {
          token.href = file.startsWith('docs/images/') ? root + file + suffix :
            `${project.repository}/raw/refs/heads/main/${file}${suffix}`;
          return;
        }
        token.href = `${project.repository}/${entry.isDirectory() ? 'tree' : 'blob'}/main/${file}${suffix}`;
      },
      renderer: {
        heading({ tokens, depth, text }) {
          const base = text.toLowerCase().replace(/[^\p{L}\p{N}_\s-]/gu, '').trim().replace(/\s+/g, '-');
          const count = counts.get(base) ?? 0;
          counts.set(base, count + 1);
          const id = count ? base + '-' + count : base;
          return `<h${depth} id="${id}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
        },
      },
    });
    await render(guide.route, {
      title: guide.title, current: 'Docs', root, scripts: ['guides.js'],
      body: `<div class="guide-layout"><aside>
<details id="guide-index"><summary>Guide index</summary>
<input type="search" aria-label="Find a guide" placeholder="Find a guide" hidden>
<nav aria-label="Guides">${guideIndex(guides, guide)}</nav><span role="status"></span></details>
</aside>
<article class="guide prose">${parser.parse(guide.markdown)}</article></div>`,
    });
  }
}
