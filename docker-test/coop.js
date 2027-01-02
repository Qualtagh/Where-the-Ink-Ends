import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import readline from 'node:readline';
import { before, describe, test } from 'node:test';

const ROOT = path.dirname(import.meta.dirname);
const IMAGE = 'where-the-ink-ends-player';
const BUILD_MS = 15 * 60_000;
const GAME_MS = 2 * 60_000;

before(() => {
  execFileSync('docker', ['build', '--tag', IMAGE, '--file', path.join(ROOT, 'docker-test', 'Dockerfile'), ROOT], { stdio: 'inherit', timeout: BUILD_MS });
}, { timeout: BUILD_MS });

// A player in a container of its own, who tells how the game goes line by line.
function startPlayer(t, ...args) {
  const name = `${IMAGE}-${crypto.randomUUID()}`;
  const player = spawn('docker', ['run', '--rm', '--interactive', '--init', '--ipc=private', '--shm-size=1g', '--name', name, IMAGE, ...args], { stdio: ['pipe', 'pipe', 'inherit'] });
  const exited = once(player, 'exit').then(([status]) => status);
  t.after(() => {
    if (player.exitCode === null) execFileSync('docker', ['rm', '--force', name], { stdio: 'ignore' });
  });
  const lines = readline.createInterface({ input: player.stdout });
  const hear = (word) => new Promise((resolve, reject) => {
    lines.on('line', (line) => {
      const [first, rest] = line.split(' ');
      if (first === word) resolve(rest);
    });
    exited.then((status) => reject(new Error(`${args[0]} ended with ${status} before "${word}"`)));
  });
  return { hear, exited, tell: (line) => player.stdin.write(`${line}\n`) };
}

describe('co-op', { concurrency: true }, () => {
  for (const [hostBrowser, guestBrowser] of [['chromium', 'firefox'], ['firefox', 'chromium']]) {
    test(`a guest in ${guestBrowser} joins a host in ${hostBrowser}, stays, and learns that the host left`, { timeout: GAME_MS }, async (t) => {
      const host = startPlayer(t, 'host', hostBrowser);
      const met = host.hear('met');
      met.catch(() => {});
      const guest = startPlayer(t, 'guest', guestBrowser, await host.hear('code'));
      await Promise.all([met, guest.hear('stayed')]);
      host.tell('leave');
      assert.deepEqual(await Promise.all([host.exited, guest.exited]), [0, 0]);
    });
  }
});
