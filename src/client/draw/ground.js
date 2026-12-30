import { FONT } from '../art/fonts.js';
import { context, createCanvas } from '../art/bake.js';
import { blightAt, terrainAt } from '../../shared/map.js';
import { hash, noise } from '../../shared/noise.js';
import { TERRAIN } from '../../shared/terrain.js';

const CELL_WIDTH = 0.36;
const CELL_HEIGHT = 0.46;
const TONE_BLUR = 0.32;
const EDGE = 1.25;
const TONE_UNIT = 12;

const TEXT = Object.freeze({
  [TERRAIN.GRASS]: {
    marks: '",\'`;,"v,.', weight: 0.9,
    night: { ink: [122, 134, 82], tone: [45, 51, 35] }, day: { ink: [150, 152, 108], tone: [207, 202, 164] },
  },
  [TERRAIN.FOREST]: {
    marks: '%&"*;,v"§', weight: 0.95,
    night: { ink: [88, 110, 74], tone: [32, 41, 31] }, day: { ink: [134, 146, 108], tone: [190, 193, 157] },
  },
  [TERRAIN.DIRT]: {
    marks: '.:·.,:°.', weight: 0.85,
    night: { ink: [164, 136, 98], tone: [80, 64, 47] }, day: { ink: [176, 146, 110], tone: [226, 206, 174] },
  },
  [TERRAIN.FARM]: {
    marks: '~', weight: 1, isEven: true,
    night: { ink: [128, 102, 70], tone: [56, 44, 32] }, day: { ink: [158, 124, 86], tone: [212, 186, 146] },
  },
  [TERRAIN.WATER]: {
    marks: '~≈~-~', weight: 0.9,
    night: { ink: [108, 152, 170], tone: [34, 58, 71] }, day: { ink: [120, 152, 158], tone: [176, 199, 199] },
  },
  [TERRAIN.PLANK]: {
    marks: '=', weight: 1, isEven: true,
    night: { ink: [132, 96, 63], tone: [72, 52, 37] }, day: { ink: [160, 124, 90], tone: [208, 178, 142] },
  },
  [TERRAIN.CAVE]: {
    marks: '.,`°·:_', weight: 0.7,
    night: { ink: [112, 104, 92], tone: [38, 35, 31] }, day: { ink: [128, 119, 106], tone: [198, 188, 171] },
  },
  [TERRAIN.BLIGHT]: {
    marks: 'aeionrstlcu.,', weight: 0.8,
    night: { ink: [150, 144, 130], tone: [19, 18, 18] }, day: { ink: [168, 160, 148], tone: [236, 231, 221] },
  },
  [TERRAIN.BLANK]: {
    marks: ' ', weight: 0,
    night: { ink: [0, 0, 0], tone: [12, 12, 14] }, day: { ink: [0, 0, 0], tone: [247, 243, 235] },
  },
});
const SHADE_CONTRAST = Object.freeze({ night: 1, day: 0.22 });

export const CHUNK = 16;

export function readChunk(chunkColumn, chunkRow) {
  const left = chunkColumn * CHUNK;
  const top = chunkRow * CHUNK;
  const cells = [];
  for (let row = Math.floor((top - EDGE) / CELL_HEIGHT); row * CELL_HEIGHT < top + CHUNK + EDGE; row += 1) {
    for (let column = Math.floor((left - EDGE) / CELL_WIDTH); column * CELL_WIDTH < left + CHUNK + EDGE; column += 1) {
      cells.push(readCell(column, row, left, top));
    }
  }
  return cells;
}

export function paintChunk(cells, unit, time) {
  const canvas = createCanvas(CHUNK * unit, CHUNK * unit);
  const span = CHUNK + EDGE * 2;
  const tones = createCanvas(span * TONE_UNIT, span * TONE_UNIT);
  const toneCtx = context(tones);
  toneCtx.translate(EDGE * TONE_UNIT, EDGE * TONE_UNIT);
  paintTones(toneCtx, cells, TONE_UNIT, time);
  const soft = createCanvas(tones.width, tones.height);
  const softCtx = context(soft);
  softCtx.filter = `blur(${TONE_BLUR * TONE_UNIT}px)`;
  softCtx.drawImage(tones, 0, 0);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(soft, -EDGE * unit, -EDGE * unit, span * unit, span * unit);
  paintMarks(ctx, cells, unit, time);
  return canvas;
}

export function toneOf(terrain, time) {
  return `#${TEXT[terrain][time].tone.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

function readCell(column, row, left, top) {
  const x = (column + 0.5) * CELL_WIDTH;
  const y = (row + 0.5) * CELL_HEIGHT;
  const terrain = terrainAt(x, y);
  return {
    x: x - left,
    y: y - top,
    terrain,
    chance: hash(column, row),
    driftX: (hash(column + 0.5, row) - 0.5) * 0.32,
    driftY: (hash(column, row + 0.5) - 0.5) * 0.4,
    shade: terrain === TERRAIN.BLANK ? 1 : 0.72 + noise(x * 0.45, y * 0.45) * 0.4 + hash(row, column) * 0.22,
    faded: terrain === TERRAIN.BLIGHT ? blightAt(x, y) : 0,
  };
}

function paintTones(ctx, cells, unit, time) {
  prepare(ctx, CELL_HEIGHT * 2 * unit, FONT.SYMBOLS);
  for (const cell of cells) {
    ctx.fillStyle = shaded(TEXT[cell.terrain][time].tone, cell.shade, time);
    ctx.fillText('■', cell.x * unit, cell.y * unit);
  }
}

function paintMarks(ctx, cells, unit, time) {
  prepare(ctx, 0.5 * unit, FONT.SANS);
  for (const cell of cells) {
    const { marks, weight, isEven, [time]: { ink } } = TEXT[cell.terrain];
    if (cell.chance > weight * (1 - cell.faded * 0.85)) continue;
    const mark = marks[Math.floor(cell.chance * 997) % marks.length];
    const driftX = isEven ? 0 : cell.driftX;
    const driftY = isEven ? 0 : cell.driftY;
    ctx.globalAlpha = 0.8 - cell.faded * 0.45;
    ctx.fillStyle = shaded(ink, cell.shade, time);
    ctx.fillText(mark, (cell.x + driftX) * unit, (cell.y + driftY) * unit);
  }
  ctx.globalAlpha = 1;
}

function prepare(ctx, size, family) {
  ctx.font = `${size}px "${family}"`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
}

function shaded(rgb, shade, time) {
  const factor = 1 + (shade - 1) * SHADE_CONTRAST[time];
  return `rgb(${rgb.map((value) => Math.round(value * factor)).join(' ')})`;
}
