import { Application, Graphics } from '/node_modules/pixi.js/dist/pixi.mjs';
import { bakeAtlas } from './atlas.js';
import { createRenderer, PIXELS_PER_UNIT } from './render.js';
import { FACTION, FONT, VERB } from '../shared/constants.js';
import { GLYPH, glyphs, glyphById } from '../shared/glyphs.js';
import { layoutBeam, layoutPulse } from '../shared/beam.js';

const ANGLE_COUNT = 16;
const COLS = 4;
const RING_ROWS = 4;
const PAIR_DEGREES = [
  [21, 23],
  [44, 46],
  [67, 69],
  [88, 90],
];
const PULSE_DEGREES = [0, 22.5, 45, 67.5];
const CELL = 8.2;
const BEAM_DRAW_LENGTH = 3.4;
const LABEL_BAND = 1.7;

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
  const world = beamWorld();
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

  const labels = world.strokes.map((stroke) => makeLabel(labelsRoot, stroke));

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

function beamWorld() {
  const strokes = [];
  for (let i = 0; i < ANGLE_COUNT; i += 1) {
    strokes.push(beamStroke(i, i % COLS, Math.floor(i / COLS), (i * Math.PI * 2) / ANGLE_COUNT));
  }
  PAIR_DEGREES.forEach((pair, pairIndex) => {
    pair.forEach((degrees, side) => {
      const id = ANGLE_COUNT + pairIndex * 2 + side;
      const col = (pairIndex * 2 + side) % COLS;
      const row = RING_ROWS + Math.floor((pairIndex * 2 + side) / COLS);
      strokes.push(beamStroke(id, col, row, (degrees * Math.PI) / 180));
    });
  });
  const pairRows = Math.ceil((PAIR_DEGREES.length * 2) / COLS);
  PULSE_DEGREES.forEach((degrees, index) => {
    const id = ANGLE_COUNT + PAIR_DEGREES.length * 2 + index;
    const col = index % COLS;
    const row = RING_ROWS + pairRows + Math.floor(index / COLS);
    strokes.push(beamStroke(
      id,
      col,
      row,
      (degrees * Math.PI) / 180,
      GLYPH.PULSE,
    ));
  });
  const pulseRows = Math.ceil(PULSE_DEGREES.length / COLS);
  return {
    width: COLS * CELL,
    height: (RING_ROWS + pairRows + pulseRows) * CELL,
    heroId: null,
    selectedId: null,
    entities: [],
    terrain: [],
    projectiles: [],
    strokes,
  };
}

function beamStroke(id, col, row, angle, glyphId) {
  return {
    id,
    kind: VERB.BEAM,
    faction: FACTION.PLAYER,
    col,
    row,
    x: col * CELL + CELL / 2,
    y: row * CELL + LABEL_BAND + (CELL - LABEL_BAND) / 2,
    angle,
    length: BEAM_DRAW_LENGTH,
    glyphId,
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
  for (const stroke of world.strokes) {
    const topLeft = camera.toScreen(stroke.col * CELL, stroke.row * CELL);
    const bottomRight = camera.toScreen((stroke.col + 1) * CELL, (stroke.row + 1) * CELL);
    guides.rect(topLeft.x, topLeft.y, bottomRight.x - topLeft.x, bottomRight.y - topLeft.y);
    guides.stroke({ width: 1, color: 0x8a7358, alpha: 0.22 });

    const origin = camera.toScreen(stroke.x, stroke.y);
    const tip = camera.toScreen(
      stroke.x + Math.cos(stroke.angle) * stroke.length,
      stroke.y + Math.sin(stroke.angle) * stroke.length,
    );
    guides.moveTo(origin.x, origin.y);
    guides.lineTo(tip.x, tip.y);
    guides.stroke({ width: 1, color: 0x8a7358, alpha: 0.35 });
    guides.circle(origin.x, origin.y, Math.max(2.2, unit * 0.08));
    guides.fill({ color: 0x2f6f8f, alpha: 0.9 });
  }
}

function makeLabel(root, stroke) {
  const node = document.createElement('div');
  node.className = 'beam-label';
  const angle = document.createElement('div');
  angle.className = 'beam-label-angle';
  angle.textContent = `${formatDegrees(stroke.angle)}°`;
  const strokes = document.createElement('div');
  strokes.className = 'beam-label-strokes';
  const caption = strokeCaption(stroke);
  strokes.textContent = caption.core;
  node.append(angle, strokes);
  const facing = document.createElement('div');
  facing.className = 'beam-label-facing';
  facing.textContent = caption.facing;
  node.append(facing);
  if (caption.fringe) {
    const fringe = document.createElement('div');
    fringe.className = 'beam-label-strokes';
    fringe.textContent = caption.fringe;
    node.append(fringe);
  }
  root.append(node);
  return { node, stroke };
}

function placeLabels(labels, world, camera) {
  for (const label of labels) {
    const screen = camera.toScreen(label.stroke.col * CELL + 0.18, label.stroke.row * CELL + 0.1);
    label.node.style.left = `${screen.x}px`;
    label.node.style.top = `${screen.y}px`;
  }
}

function strokeCaption(stroke) {
  const layout = stroke.glyphId === GLYPH.PULSE ? layoutPulse : layoutBeam;
  const placed = layout(
    { x: stroke.x, y: stroke.y },
    stroke.angle,
    stroke.length,
  );
  const corePieces = placed.filter((piece) => !piece.fringe);
  const core = uniqueGlyphs(corePieces);
  const fringe = uniqueGlyphs(placed.filter((piece) => piece.fringe));
  const kind = stroke.glyphId === GLYPH.PULSE ? 'pulse' : 'beam';
  const coreText = `${kind} ${core.map(glyphCaption).join(' ')} · ${corePieces.length}`;
  const sequence = corePieces.slice(0, 8).map((piece) => glyphById(piece.glyphId)?.character ?? '').join('');
  const facingText = sequence ? `run ${sequence}` : '';
  if (fringe.length === 0) return { core: coreText, facing: facingText, fringe: '' };
  return {
    core: coreText,
    facing: facingText,
    fringe: `fringe ${fringe.map((glyphId) => glyphById(glyphId)?.character ?? '').join('')}`,
  };
}

function uniqueGlyphs(pieces) {
  const seen = [];
  for (const piece of pieces) {
    if (!seen.includes(piece.glyphId)) seen.push(piece.glyphId);
  }
  return seen;
}

function glyphCaption(glyphId) {
  const glyph = glyphById(glyphId);
  return `${glyphId} ${glyph.character}`;
}

function formatDegrees(angle) {
  const degrees = (angle * 180) / Math.PI;
  const wrapped = ((degrees % 360) + 360) % 360;
  return Number.isInteger(wrapped) ? String(wrapped) : wrapped.toFixed(1);
}
