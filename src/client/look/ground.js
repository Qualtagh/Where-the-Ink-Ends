import { FONT } from '../../shared/constants.js';
import { context, createCanvas } from '../art/bake.js';
import { blightAt, FIELD, hash, noise, TERRAIN, terrainAt } from './layout.js';

const CELL_WIDTH = 0.36;
const CELL_HEIGHT = 0.46;
const TONE_BLUR = 0.32;

const TEXT = Object.freeze({
  [TERRAIN.GRASS]: { marks: '",\'`;,"v,.', ink: [122, 134, 82], tone: [45, 51, 35], weight: 0.9 },
  [TERRAIN.FOREST]: { marks: '%&"*;,v"§', ink: [88, 110, 74], tone: [32, 41, 31], weight: 0.95 },
  [TERRAIN.DIRT]: { marks: '.:·.,:°.', ink: [164, 136, 98], tone: [80, 64, 47], weight: 0.85 },
  [TERRAIN.WATER]: { marks: '~≈~-~', ink: [108, 152, 170], tone: [34, 58, 71], weight: 0.9 },
  [TERRAIN.PLANK]: { marks: '=', ink: [132, 96, 63], tone: [72, 52, 37], weight: 1 },
  [TERRAIN.BLIGHT]: { marks: 'aeionrstlcu.,', ink: [150, 144, 130], tone: [19, 18, 18], weight: 0.8 },
});

export function paintGround(pixelsPerUnit) {
  const canvas = createCanvas(FIELD.width * pixelsPerUnit, FIELD.height * pixelsPerUnit);
  const tones = createCanvas(canvas.width, canvas.height);
  const cells = readCells();
  paintTones(context(tones), cells, pixelsPerUnit);
  const ctx = context(canvas);
  ctx.filter = `blur(${TONE_BLUR * pixelsPerUnit}px)`;
  ctx.drawImage(tones, 0, 0);
  ctx.filter = 'none';
  paintMarks(ctx, cells, pixelsPerUnit);
  return canvas;
}

function readCells() {
  const cells = [];
  for (let row = 0; row < FIELD.height / CELL_HEIGHT; row += 1) {
    for (let column = 0; column < FIELD.width / CELL_WIDTH; column += 1) {
      const x = (column + 0.5) * CELL_WIDTH;
      const y = (row + 0.5) * CELL_HEIGHT;
      const terrain = terrainAt(x, y);
      cells.push({
        x, y, terrain,
        chance: hash(column, row),
        shade: 0.72 + noise(x * 0.45, y * 0.45) * 0.4 + hash(row, column) * 0.22,
        faded: terrain === TERRAIN.BLIGHT ? blightAt(x, y) : 0,
      });
    }
  }
  return cells;
}

function paintTones(ctx, cells, unit) {
  prepare(ctx, CELL_HEIGHT * 1.5 * unit, FONT.SYMBOLS);
  for (const cell of cells) {
    ctx.fillStyle = shaded(TEXT[cell.terrain].tone, cell.shade);
    ctx.fillText('█', cell.x * unit, cell.y * unit);
  }
}

function paintMarks(ctx, cells, unit) {
  prepare(ctx, 0.5 * unit, FONT.SANS);
  for (const cell of cells) {
    const { marks, ink, weight } = TEXT[cell.terrain];
    if (cell.chance > weight * (1 - cell.faded * 0.85)) continue;
    const mark = marks[Math.floor(cell.chance * 997) % marks.length];
    const planks = cell.terrain === TERRAIN.PLANK;
    const driftX = planks ? 0 : (hash(cell.x, cell.y) - 0.5) * 0.32;
    const driftY = planks ? 0 : (hash(cell.y, cell.x) - 0.5) * 0.4;
    ctx.globalAlpha = 0.8 - cell.faded * 0.45;
    ctx.fillStyle = shaded(ink, cell.shade);
    ctx.fillText(mark, (cell.x + driftX) * unit, (cell.y + driftY) * unit);
  }
  ctx.globalAlpha = 1;
}

function prepare(ctx, size, family) {
  ctx.font = `${size}px "${family}"`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
}

function shaded(rgb, shade) {
  return `rgb(${rgb.map((value) => Math.round(value * shade)).join(' ')})`;
}
