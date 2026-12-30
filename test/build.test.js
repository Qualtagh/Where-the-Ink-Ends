import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildSite } from '../tools/build.js';

const SERVER = fileURLToPath(new URL('../server.js', import.meta.url));
const LAYOUT = [
  { urlPath: 'code/', source: 'lib' },
  { urlPath: 'vendor/engine.mjs', source: 'packages/engine/dist/engine.min.mjs' },
  { urlPath: '', source: 'pages' },
];
const VALID_SITE = {
  'pages/index.html': '<script type="module" src="code/main.js"></script>',
  'lib/main.js': "import './deep/part.js';",
  'lib/deep/part.js': 'export const half = 1 / 2;',
  'packages/engine/dist/engine.min.mjs': 'export {};',
  'packages/engine/dist/engine.mjs': 'export {};',
};

function createSite(t, files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'site-build-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(root, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
  return { root, layout: LAYOUT, outDir: path.join(root, 'out') };
}

function listFiles(directory) {
  return fs
    .readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((item) => item.isFile())
    .map((item) => path.relative(directory, path.join(item.parentPath, item.name)))
    .map((name) => name.split(path.sep).join('/'))
    .sort();
}

test('build places every source at its site path and drops stale output', (t) => {
  const site = createSite(t, { ...VALID_SITE, 'out/stale.js': '' });
  buildSite(site);
  assert.deepEqual(listFiles(site.outDir), [
    'code/deep/part.js',
    'code/main.js',
    'index.html',
    'vendor/engine.mjs',
  ]);
});

for (const [name, content] of [
  ['pages/page.html', '<script src="/code/main.js"></script>'],
  ['pages/map.html', '{"imports":{"engine":"/vendor/engine.mjs"}}'],
  ['pages/page.css', 'src: url("/fonts/a.ttf");'],
  ['lib/static.js', "import { a } from '/code/a.js';"],
  ['lib/dynamic.js', "await import('/code/a.js');"],
  ['lib/list.js', "const files = ['/node_modules/heap/index.js'];"],
]) {
  test(`build rejects the absolute URL in ${name} and keeps the previous output`, (t) => {
    const site = createSite(t, { ...VALID_SITE, [name]: content, 'out/previous.js': '' });
    assert.throws(() => buildSite(site), new RegExp(`${path.basename(name)}:1:`));
    assert.deepEqual(listFiles(site.outDir), ['previous.js']);
  });
}

test('server maps site paths to sources and refuses to leave them', { timeout: 15_000 }, async (t) => {
  const port = await findFreePort();
  const server = spawn(process.execPath, [SERVER, '--port', String(port)], {
    stdio: ['ignore', 'pipe', 'inherit'],
    timeout: 10_000,
  });
  t.after(() => server.kill());
  await once(server.stdout, 'data');
  const status = async (urlPath) => {
    const response = await fetch(`http://127.0.0.1:${port}${urlPath}`);
    await response.arrayBuffer();
    return response.status;
  };
  assert.equal(await status('/'), 200);
  assert.equal(await status('/vendor/pixi.mjs'), 200);
  assert.equal(await status('/vendor/missing.mjs'), 404);
  assert.equal(await status('/..%2fpackage.json'), 400);
  assert.equal(await status('/src/..%2f..%2fpackage.json'), 400);
});

async function findFreePort() {
  const probe = net.createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address();
  probe.close();
  await once(probe, 'close');
  return port;
}
