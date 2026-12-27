import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { instrumentColors } from '../packages/react-native/src/tokens.ts';
import { project } from './config.mjs';

export function appLinks(root) {
  return `<meta name="theme-color" content="${instrumentColors.graphite}">
<link rel="manifest" href="${root}manifest.webmanifest">
<link rel="apple-touch-icon" href="${root}assets/icon-192.png">`;
}

export async function buildOffline(output) {
  const manifest = {
    name: project.name, description: project.description,
    start_url: './workspace/', scope: './', display: 'standalone',
    background_color: instrumentColors.graphite, theme_color: instrumentColors.graphite,
    icons: [192, 512].map(size => ({
      src: './assets/icon-' + size + '.png', sizes: size + 'x' + size, type: 'image/png',
    })),
    shortcuts: [
      { name: 'Run library', url: './workspace/#library' },
      { name: 'Signal generator', url: './workspace/?source=generator' },
    ],
  };
  await writeFile(join(output, 'manifest.webmanifest'), JSON.stringify(manifest));

  const files = await readdir(output, { recursive: true, withFileTypes: true });
  const paths = files.filter(file => file.isFile())
    .map(file => relative(output, join(file.parentPath, file.name)).split(sep).join('/'))
    .filter(path => path !== 'sw.js' && !/(^|\/)\./.test(path)).sort();
  const resources = {};
  for (const path of paths) {
    const bytes = await readFile(join(output, path));
    const url = ('./' + path).replace(/\/index\.html$/, '/');
    resources[url] = 'sha256-' + createHash('sha256').update(bytes).digest('base64');
  }
  const source = await readFile(new URL('./worker.js', import.meta.url), 'utf8');
  const list = JSON.stringify(resources, null, 2);
  const version = createHash('sha256').update(list).update(source).digest('hex');
  await writeFile(join(output, 'sw.js'), `const version = "${version}";\nconst resources = ${list};\n${source}`);
}
