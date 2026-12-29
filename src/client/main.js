import { Application } from '/node_modules/pixi.js/dist/pixi.mjs';
import { bakeAtlas } from './atlas.js';
import { createCamera } from './camera.js';
import { createRenderer } from './render.js';
import { COMMAND } from '../shared/commands.js';
import { FONT } from '../shared/constants.js';
import { glyphs } from '../shared/glyphs.js';
import { tick } from '../shared/sim.js';
import { createWorld } from '../shared/world.js';

boot();

async function boot() {
  const canvas = document.querySelector('#view');
  const keys = new Set();

  window.addEventListener('keydown', (event) => {
    keys.add(event.key.toLowerCase());
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
  });

  await document.fonts.ready;
  await Promise.all([
    document.fonts.load(`16px "${FONT.SANS}"`),
    document.fonts.load(`16px "${FONT.SYMBOLS}"`),
    document.fonts.load(`16px "${FONT.EMOJI}"`),
  ]);

  const app = new Application();
  await app.init({
    canvas,
    resizeTo: window,
    background: '#f3ead7',
    antialias: true,
    preference: 'webgl',
    resolution: window.devicePixelRatio || 1,
    autoDensity: true,
  });

  const atlas = await bakeAtlas(glyphs);
  const renderer = createRenderer(app, atlas);
  const camera = createCamera(app.screen.width, app.screen.height);
  let world = createWorld();
  renderer.draw(world, camera);

  app.ticker.add((ticker) => {
    world = tick(world, ticker.deltaMS / 1000, moveCommands(keys));
    renderer.draw(world, camera);
  });
}

function moveCommands(keys) {
  let dx = 0;
  let dy = 0;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  if (dx === 0 && dy === 0) return [];
  return [{ type: COMMAND.MOVE_HERO, dx, dy }];
}
