import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVER_PORT } from './src/shared/constants.js';
import { SITE_LAYOUT, resolveInside, resolveSiteFile } from './tools/site.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const HOST = '127.0.0.1';
const PORT = resolvePort();

const TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
};

const server = http.createServer((request, response) => {
  const filePath = resolveRequest(request.url ?? '/');
  if (!filePath) {
    response.writeHead(400);
    response.end();
    return;
  }
  fs.readFile(filePath, (error, data) => {
    if (error) {
      response.writeHead(error.code === 'ENOENT' ? 404 : 500);
      response.end();
      return;
    }
    const type = TYPES[path.extname(filePath)] ?? 'application/octet-stream';
    response.writeHead(200, { 'Content-Type': type });
    response.end(data);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`http://${HOST}:${PORT}`);
});

function resolvePort() {
  const argPort = portFromArgv(process.argv);
  if (argPort !== undefined) return argPort;
  if (process.env.PORT) return parsePort(process.env.PORT);
  return SERVER_PORT;
}

function portFromArgv(argv) {
  const index = argv.indexOf('--port');
  if (index !== -1 && argv[index + 1] !== undefined) {
    return parsePort(argv[index + 1]);
  }
  const prefixed = argv.find((arg) => arg.startsWith('--port='));
  if (prefixed) return parsePort(prefixed.slice('--port='.length));
  return undefined;
}

function parsePort(value) {
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid port: ${value}`);
  }
  return port;
}

function resolveRequest(url) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(url, `http://${HOST}`).pathname);
  } catch {
    return null;
  }
  if (pathname.includes('\0')) return null;

  if (pathname.startsWith('/node_modules/pixi.js/')) {
    return resolveInside(
      path.join(ROOT, 'node_modules', 'pixi.js'),
      pathname.slice('/node_modules/pixi.js/'.length),
    );
  }
  if (pathname.startsWith('/node_modules/pathfinding/src/')) {
    return resolveInside(
      path.join(ROOT, 'node_modules', 'pathfinding', 'src'),
      pathname.slice('/node_modules/pathfinding/src/'.length),
    );
  }
  if (pathname === '/node_modules/heap/index.js') {
    return resolveInside(path.join(ROOT, 'node_modules', 'heap'), 'index.js');
  }
  if (pathname === '/node_modules/heap/lib/heap.js') {
    return resolveInside(path.join(ROOT, 'node_modules', 'heap', 'lib'), 'heap.js');
  }
  return resolveSiteFile(ROOT, SITE_LAYOUT, pathname === '/' ? 'index.html' : pathname.slice(1));
}
