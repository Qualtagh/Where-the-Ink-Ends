import { Application, Text } from '/node_modules/pixi.js/dist/pixi.mjs';
import { bakeAtlas } from './atlas.js';
import { COMMAND } from '../shared/commands.js';
import { FONT } from '../shared/constants.js';
import { glyphById, glyphs } from '../shared/glyphs.js';
import { tick } from '../shared/sim.js';
import { createWorld, entityById } from '../shared/world.js';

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
  });

  await bakeAtlas(glyphs);

  const labels = new Map();
  let world = createWorld();
  drawWorld(app, labels, world);

  app.ticker.add((ticker) => {
    world = tick(world, ticker.deltaMS / 1000, moveCommands(keys));
    drawWorld(app, labels, world);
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

function drawWorld(app, labels, world) {
  const cell = 28;
  for (let y = 0; y < world.height; y += 1) {
    for (let x = 0; x < world.width; x += 1) {
      place(app, labels, `t:${x}:${y}`, world.terrain[y][x], x, y, cell, 0.55);
    }
  }
  for (const entity of world.entities) {
    place(app, labels, `e:${entity.id}`, entity.glyphId, entity.x, entity.y, cell, 1);
  }
  const hero = entityById(world, world.heroId);
  if (hero?.heldGlyphId) {
    place(app, labels, 'held', hero.heldGlyphId, hero.x + 0.45, hero.y + 0.35, cell, 0.7);
  }
}

function place(app, labels, key, glyphId, x, y, cell, scale) {
  const glyph = glyphById(glyphId);
  if (!glyph) return;
  let label = labels.get(key);
  if (!label) {
    label = new Text({
      text: glyph.character,
      style: {
        fontFamily: `"${FONT.EMOJI}", "${FONT.SYMBOLS}", "${FONT.SANS}"`,
        fontSize: 22,
        fill: '#5c4a32',
      },
    });
    label.anchor.set(0.5);
    app.stage.addChild(label);
    labels.set(key, label);
  }
  label.x = (x + 0.5) * cell;
  label.y = (y + 0.5) * cell;
  label.scale.set(scale * glyph.size);
}
