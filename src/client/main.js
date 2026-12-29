import { Application } from '/node_modules/pixi.js/dist/pixi.mjs';
import { bakeAtlas } from './atlas.js';
import { createCamera } from './camera.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { FONT } from '../shared/constants.js';
import { glyphs } from '../shared/glyphs.js';
import { tick } from '../shared/sim.js';
import { createWorld, entityById } from '../shared/world.js';

boot();

async function boot() {
  const canvas = document.querySelector('#view');
  const hudRoot = document.querySelector('#hud');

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
  const input = createInput(canvas, { camera });
  let world = createWorld();

  const restart = () => {
    world = createWorld();
    followHero(camera, world);
    renderer.draw(world, camera);
    hud.draw(world);
  };
  const hud = createHud(hudRoot, { onRestart: restart, camera, canvas });

  followHero(camera, world);
  renderer.draw(world, camera);
  hud.draw(world);

  app.ticker.add((ticker) => {
    camera.viewWidth = app.screen.width;
    camera.viewHeight = app.screen.height;
    camera.worldWidth = world.width;
    camera.worldHeight = world.height;
    input.observe(world);
    const commands = input.commands(world);
    world = tick(world, ticker.deltaMS / 1000, commands);
    followHero(camera, world);
    renderer.draw(world, camera);
    hud.draw(world);
  });
}

function followHero(camera, world) {
  const hero = entityById(world, world.heroId);
  if (!hero || typeof camera.follow !== 'function') return;
  if (camera.follow.length >= 2) camera.follow(hero.x, hero.y);
  else camera.follow(hero);
}
