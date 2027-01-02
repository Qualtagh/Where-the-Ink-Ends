import { hash } from '../../shared/noise.js';
import { alphaOf, bakeText, context, createCanvas, repaint } from './bake.js';
import { toOklab } from './colour.js';
import { FONT } from './fonts.js';
import { inkBounds, largestPiece } from './silhouette.js';

// Mud shows on light things and dust on dark ones.
const MUD = '#553722';
const DUST = '#85694a';
const DARK = 0.5;

// Where dirt gathers, as shares of the skin or of the whole thing: x, y, width, height and turn.
const PLACES = Object.freeze({
  face: { isOnSkin: true, smudges: [[0.2, 0.7, 0.36, 0.22, -0.5], [0.66, 0.2, 0.42, 0.17, 0.3], [0.6, 0.93, 0.36, 0.14, -0.15], [0.86, 0.66, 0.24, 0.16, 0.6]] },
  foot: { isOnSkin: true, smudges: [[0.25, 0.85, 0.4, 0.2, 0], [0.62, 0.72, 0.4, 0.24, -0.3], [0.75, 0.3, 0.2, 0.3, 0.2]] },
  clothes: { isOnSkin: false, smudges: [[0.38, 0.93, 0.44, 0.16, 0], [0.6, 0.9, 0.44, 0.18, 0.1], [0.6, 0.52, 0.24, 0.13, -0.5], [0.42, 0.7, 0.2, 0.13, 0.6]] },
  boot: { isOnSkin: false, smudges: [[0.3, 0.9, 0.6, 0.26, 0], [0.7, 0.86, 0.6, 0.28, 0]] },
});
// A smudge is a stain wiped along its length, with crumbs of earth about it.
const STAIN = Object.freeze({ count: 44, size: [0.2, 0.55], flatness: 0.4, alpha: 0.08, spread: 0.45 });
const CRUMBS = Object.freeze({ count: 6, size: [0.025, 0.06], flatness: 0.8, alpha: 0.35, spread: 0.7 });
// How far a smudge strays from its place, and how faint it can be beside the strongest.
const DRIFT = 0.07;
const FAINTEST = 0.4;
// How far a colour may be from that of the skin, in lightness and in tint.
const SAME_SKIN = Object.freeze({ light: 0.07, tint: 0.035 });

// Lays dirt over a finished picture, within what it may lie on, so that hair, eyes and mouth stay clean.
export function bakeDirt(clean, place, seed) {
  const { isOnSkin, smudges } = PLACES[place];
  const colour = commonColour(clean);
  const ground = copyOf(clean);
  if (isOnSkin) repaint(ground, (data, width, height) => keepSkin(data, width, height, colour));
  const dirt = scatter(ground, smudges, seed);
  const ctx = context(dirt);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(ground, 0, 0);
  // Coloured last, because many faint layers would lose their hue to rounding.
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = toOklab(colour)[0] < DARK ? DUST : MUD;
  ctx.fillRect(0, 0, dirt.width, dirt.height);
  const result = copyOf(clean);
  context(result).drawImage(dirt, 0, 0);
  return result;
}

function copyOf(canvas) {
  const copy = createCanvas(canvas.width, canvas.height);
  context(copy).drawImage(canvas, 0, 0);
  return copy;
}

function scatter(ground, smudges, seed) {
  const { width, height } = ground;
  const { data } = context(ground).getImageData(0, 0, width, height);
  const area = inkBounds(alphaOf(data), width, height);
  const layer = createCanvas(width, height);
  const isMirrored = hash(seed) < 0.5;
  smudges.forEach(([x, y, across, down, turn], i) => {
    smear(context(layer), area, isMirrored ? [1 - x, y, across, down, -turn] : [x, y, across, down, turn], seed * 31 + i * 7);
  });
  return layer;
}

function smear(ctx, { left, top, width, height }, [x, y, across, down, turn], seed) {
  const chance = createChance(seed);
  const near = (reach) => (chance() + chance() - 1) * reach;
  const speck = bakeText('●', { family: FONT.SYMBOLS });
  const wide = across * width;
  const tall = down * height;
  const strength = FAINTEST + chance() * (1 - FAINTEST);
  ctx.save();
  ctx.translate(left + (x + near(DRIFT)) * width, top + (y + near(DRIFT)) * height);
  ctx.rotate(turn + near(0.4));
  for (const { count, size: [least, most], flatness, alpha, spread } of [STAIN, CRUMBS]) {
    ctx.globalAlpha = alpha * strength;
    for (let i = 0; i < count; i += 1) {
      const size = (least + chance() * (most - least)) * wide;
      ctx.drawImage(speck, near(spread) * wide - size / 2, near(spread * 1.3) * tall - (size * flatness) / 2, size, size * flatness);
    }
  }
  ctx.restore();
}

function createChance(seed) {
  let drawn = 0;
  return () => {
    drawn += 1;
    return hash(seed, drawn);
  };
}

// The colour that fills most of the middle: on a face or a foot it is the skin.
function commonColour(canvas) {
  const { data } = context(canvas).getImageData(canvas.width * 0.3, canvas.height * 0.35, canvas.width * 0.4, canvas.height * 0.4);
  const counts = new Map();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 255) continue;
    const key = [data[i], data[i + 1], data[i + 2]].map((value) => value >> 4).join();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const [[key]] = [...counts].sort(([, a], [, b]) => b - a);
  return key.split(',').map((value) => Number(value) * 16 + 8);
}

function keepSkin(data, width, height, skin) {
  const [light, a, b] = toOklab(skin);
  const alpha = new Uint8Array(width * height);
  for (let i = 0; i < alpha.length; i += 1) {
    const at = i * 4;
    const [pixelLight, pixelA, pixelB] = toOklab([data[at], data[at + 1], data[at + 2]]);
    const isSkin = Math.abs(pixelLight - light) < SAME_SKIN.light && Math.hypot(pixelA - a, pixelB - b) < SAME_SKIN.tint;
    alpha[i] = isSkin ? data[at + 3] : 0;
  }
  const piece = largestPiece(alpha, width, height);
  for (let i = 0; i < alpha.length; i += 1) data[i * 4 + 3] = piece[i] * alpha[i];
}
