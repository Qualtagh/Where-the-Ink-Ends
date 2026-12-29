import { Application, Graphics } from '/node_modules/pixi.js/dist/pixi.mjs';
import { bakeAtlas } from './atlas.js';
import { createRenderer, PIXELS_PER_UNIT } from './render.js';
import { FACTION, FONT, STATUS } from '../shared/constants.js';
import { SLASH_TTL } from '../shared/combat.js';
import { GLYPH, glyphs } from '../shared/glyphs.js';
import { heldPose } from '../shared/hold.js';

const ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];
const FRAMES = [
  { id: 'idle', swing: null },
  { id: 'start', swing: 0 },
  { id: 'mid', swing: 0.5 },
  { id: 'end', swing: 1 },
];
const COLS = ANGLES.length;
const CELL = 5.4;
const LABEL_BAND = 1.15;

boot();

async function boot() {
  const canvas = document.querySelector('#view');
  const labelsRoot = document.querySelector('#labels');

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
  const world = swordWorld();
  const camera = {
    x: 0,
    y: 0,
    zoom: 1,
    toScreen(x, y) {
      const unit = PIXELS_PER_UNIT * this.zoom;
      return {
        x: (x - this.x) * unit,
        y: (y - this.y) * unit,
      };
    },
  };
  const guides = new Graphics();
  app.stage.addChildAt(guides, 0);

  const labels = world.cells.map((cell) => makeLabel(labelsRoot, cell));

  const draw = () => {
    fitCamera(camera, app, world);
    renderer.draw(world, camera);
    drawGuides(guides, world, camera);
    placeLabels(labels, world, camera);
  };

  draw();
  app.ticker.add(draw);
  window.addEventListener('resize', draw);
}

function swordWorld() {
  const entities = [];
  const strokes = [];
  const cells = [];
  FRAMES.forEach((frame, row) => {
    ANGLES.forEach((degrees, col) => {
      const angle = (degrees * Math.PI) / 180;
      const x = col * CELL + CELL / 2;
      const y = row * CELL + LABEL_BAND + (CELL - LABEL_BAND) / 2;
      const id = `hero-${row}-${col}`;
      const entity = {
        id,
        glyphId: GLYPH.HERO,
        x,
        y,
        facing: angle,
        faction: FACTION.PLAYER,
        hp: 5,
        status: STATUS.NONE,
        heldGlyphId: GLYPH.SLASH,
      };
      entities.push(entity);
      if (frame.swing != null) {
        strokes.push({
          id: `slash-${row}-${col}`,
          kind: 'slash',
          x,
          y,
          angle,
          length: 1.35,
          ttl: (1 - frame.swing) * SLASH_TTL,
          glyphId: GLYPH.SLASH,
        });
      }
      cells.push({ col, row, degrees, frame: frame.id, entity });
    });
  });
  return {
    width: COLS * CELL,
    height: FRAMES.length * CELL,
    heroId: null,
    selectedId: null,
    entities,
    terrain: [],
    projectiles: [],
    strokes,
    cells,
  };
}

function fitCamera(camera, app, world) {
  const zoomX = app.screen.width / (world.width * PIXELS_PER_UNIT);
  const zoomY = app.screen.height / (world.height * PIXELS_PER_UNIT);
  camera.zoom = Math.min(zoomX, zoomY);
  const unit = PIXELS_PER_UNIT * camera.zoom;
  camera.x = (world.width - app.screen.width / unit) / 2;
  camera.y = (world.height - app.screen.height / unit) / 2;
}

function drawGuides(guides, world, camera) {
  guides.clear();
  const unit = PIXELS_PER_UNIT * camera.zoom;
  for (const cell of world.cells) {
    const topLeft = camera.toScreen(cell.col * CELL, cell.row * CELL);
    const bottomRight = camera.toScreen((cell.col + 1) * CELL, (cell.row + 1) * CELL);
    guides.rect(topLeft.x, topLeft.y, bottomRight.x - topLeft.x, bottomRight.y - topLeft.y);
    guides.stroke({ width: 1, color: 0x8a7358, alpha: 0.22 });

    const origin = camera.toScreen(cell.entity.x, cell.entity.y);
    const tip = camera.toScreen(
      cell.entity.x + Math.cos(cell.entity.facing) * 1.35,
      cell.entity.y + Math.sin(cell.entity.facing) * 1.35,
    );
    guides.moveTo(origin.x, origin.y);
    guides.lineTo(tip.x, tip.y);
    guides.stroke({ width: 1, color: 0x8a7358, alpha: 0.35 });

    const swing = cell.frame === 'idle' ? undefined : frameSwing(cell.frame);
    const pose = heldPose(cell.entity, swing);
    if (!pose) continue;
    const handle = camera.toScreen(pose.x, pose.y);
    guides.circle(handle.x, handle.y, Math.max(2.2, unit * 0.07));
    guides.fill({ color: 0x2f6f8f, alpha: 0.9 });
  }
}

function frameSwing(frame) {
  if (frame === 'start') return 0;
  if (frame === 'mid') return 0.5;
  if (frame === 'end') return 1;
  return undefined;
}

function makeLabel(root, cell) {
  const node = document.createElement('div');
  node.className = 'sword-label';
  const angle = document.createElement('div');
  angle.className = 'sword-label-angle';
  angle.textContent = `${cell.degrees}°`;
  const frame = document.createElement('div');
  frame.className = 'sword-label-frame';
  frame.textContent = cell.frame;
  node.append(angle, frame);
  root.append(node);
  return { node, cell };
}

function placeLabels(labels, world, camera) {
  for (const label of labels) {
    const screen = camera.toScreen(label.cell.col * CELL + 0.16, label.cell.row * CELL + 0.08);
    label.node.style.left = `${screen.x}px`;
    label.node.style.top = `${screen.y}px`;
  }
}
