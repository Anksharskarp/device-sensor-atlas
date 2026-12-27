import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { buildOffline } from '../offline.mjs';

const scope = 'https://example.org/atlas/';

async function workspace(t) {
  const root = await mkdtemp(join(tmpdir(), 'atlas-offline-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'workspace'));
  await writeFile(join(root, 'workspace/index.html'), 'Lab');
  await writeFile(join(root, 'workspace/.DS_Store'), '');
  return root;
}

async function worker(root, caches) {
  await buildOffline(root);
  const events = {};
  const self = {
    registration: { scope }, clients: { claim() {} },
    addEventListener(type, handler) { events[type] = handler; },
  };
  runInNewContext(await readFile(join(root, 'sw.js'), 'utf8'), { self, caches, Request, Response, URL });
  return events;
}

test('an incomplete offline update fails installation and preserves the current build', async t => {
  const root = await workspace(t);
  const other = 'sensor-atlas:https://example.org/other/:v1';
  const names = new Set([other]);
  let requests;
  const caches = {
    keys: async () => [...names],
    delete: key => names.delete(key),
    open: async key => {
      names.add(key);
      return { addAll: async batch => { requests = batch; } };
    },
  };
  function dispatch(handler) {
    let task;
    handler({ waitUntil(promise) { task = promise; } });
    return task;
  }
  const first = await worker(root, caches);
  await dispatch(first.install);
  const initial = [...names].at(-1);
  const page = requests.find(r => r.url === scope + 'workspace/');
  assert.equal(page.integrity, 'sha256-' + createHash('sha256').update('Lab').digest('base64'));
  assert.equal(page.credentials, 'omit');
  assert.ok(!requests.some(r => r.url.endsWith('.DS_Store')));

  await writeFile(join(root, 'model.json'), '[1,2]');
  const next = await worker(root, caches);
  const open = caches.open;
  caches.open = async () => ({ addAll: async () => { throw new Error('Model unavailable'); } });
  await assert.rejects(dispatch(next.install), /Model unavailable/);
  assert.deepEqual([...names], [other, initial]);
  caches.open = open;
  await dispatch(next.install);
  assert.ok(requests.some(r => r.url === scope + 'model.json'));
  assert.ok(names.has(initial));
  await dispatch(next.activate);
  assert.ok(!names.has(initial));
  assert.ok(names.has(other));
  assert.equal(names.size, 2);
});

test('offline routing handles workspace links and leaves unrelated requests alone', async t => {
  const root = await workspace(t);
  const events = await worker(root, { match: async url => url });
  function request(url, mode = 'navigate', method = 'GET') {
    let result;
    events.fetch({ request: { url, mode, method }, respondWith(response) { result = response; } });
    return result;
  }
  assert.equal(await request(scope + 'workspace/?source=generator'), scope + 'workspace/');
  assert.equal(await request(scope + 'workspace/index.html#library'), scope + 'workspace/');
  assert.equal(request(scope + 'workspace?source=serial').headers.get('Location'), scope + 'workspace/?source=serial');
  assert.equal(request(scope + 'workspace/?source=probe', 'cors'), undefined);
  assert.equal(request(scope + 'workspace/', 'cors', 'POST'), undefined);
  assert.equal(request(scope + 'unknown/'), undefined);
  assert.equal(request('https://example.org/workspace/'), undefined);
});
