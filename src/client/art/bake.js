import { FONT } from './fonts.js';
import { GRADE, gradePixels, hexToRgb, INK } from './colour.js';
import { enclosedArea, gapsBelow, inkBounds, largestPiece } from './silhouette.js';

const DRAW_PX = 160;
const MARGIN = 48;
const OUTLINE_STEPS = 20;
const COLOUR_PRESENTATION = /\ufe0f/g;

export async function loadFonts() {
  await Promise.all(Object.values(FONT).map((family) => document.fonts.load(`${DRAW_PX}px "${family}"`, 'A🔥')));
}

export function bakeColour(character, { grade = GRADE.MUTED, outline = 5, rim = INK, onlyBody = false, turn = 0, keeps = null } = {}) {
  const canvas = drawGlyph(character, FONT.EMOJI, '#000', { turn });
  if (keeps) repaint(canvas, (data) => dropPixels(data, keeps));
  if (onlyBody) repaint(canvas, dropLoosePieces);
  if (keeps) repaint(canvas, mendLowerEdge);
  repaint(canvas, (data) => gradePixels(data, grade));
  return withOutline(trim(canvas), outline, rim);
}

// Keeps the light and shade of a pale emoji, but gives it another colour.
export function bakeDyed(character, colour, { grade, rim = INK }) {
  const canvas = drawGlyph(character, FONT.EMOJI, '#000');
  const target = hexToRgb(colour);
  repaint(canvas, (data) => {
    for (let i = 0; i < data.length; i += 4) {
      const light = data[i] / 255;
      target.forEach((value, channel) => { data[i + channel] = value * light; });
    }
    gradePixels(data, grade);
  });
  return withOutline(trim(canvas), 5, rim);
}

export function bakeFurred(character, { fur, hair, cover, turn, rim = INK }) {
  const hide = bakeColour(character, { outline: 0, turn });
  const ctx = context(hide);
  const strand = bakeText('ʌ', { colour: hair });
  const size = hide.height / 12;
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = cover;
  ctx.fillStyle = fur;
  ctx.fillRect(0, 0, hide.width, hide.height);
  for (let row = 0; row * size < hide.height; row += 1) {
    for (let x = (row % 2) * size * 0.6; x < hide.width; x += size * 1.2) ctx.drawImage(strand, x, row * size, size * 0.7, size);
  }
  return withOutline(hide, 5, rim);
}

export function bakeFan(bow, arrow, heading, turns) {
  const size = Math.hypot(bow.width, bow.height) * 1.6;
  const result = createCanvas(size, size);
  const ctx = context(result);
  const length = bow.width * 0.2;
  const thickness = (arrow.height / arrow.width) * length;
  ctx.translate(size / 2, size / 2);
  ctx.drawImage(bow, -bow.width / 2, -bow.height / 2);
  for (const turn of turns) {
    ctx.save();
    ctx.rotate(heading + turn);
    ctx.drawImage(arrow, bow.width * 0.56, -thickness / 2, length, thickness);
    ctx.restore();
  }
  return trim(result);
}

export function bakeBlocks(blocks, colours, { outline = 5, rim = INK } = {}) {
  const canvas = createCanvas(DRAW_PX * 2, DRAW_PX * 2);
  const ctx = context(canvas);
  for (const [shade, x, y, width, height] of blocks) {
    ctx.drawImage(bakeText('■', { family: FONT.SYMBOLS, colour: colours[shade] }), x, y, width, height);
  }
  return withOutline(trim(canvas), outline, rim);
}

export function bakeStack(base, top, overlap) {
  const lift = top.height * (1 - overlap);
  const result = createCanvas(Math.max(base.width, top.width), base.height + lift);
  const ctx = context(result);
  ctx.drawImage(base, (result.width - base.width) / 2, lift);
  ctx.drawImage(top, (result.width - top.width) / 2, 0);
  return result;
}

// A boulder set on end and darkened, so that it reads as a tall stone that someone put there.
export function bakeStandingStone(boulder, colour) {
  const { width, height } = boulder;
  const result = createCanvas(width * 0.82, height * 1.75);
  const ctx = context(result);
  ctx.drawImage(boulder, 0, 0, result.width, result.height);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = 0.62;
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, result.width, result.height);
  return result;
}

export function bakeBadge(thing, badge, share) {
  const result = createCanvas(thing.width, thing.height);
  const ctx = context(result);
  const height = thing.height * share;
  const width = (badge.width / badge.height) * height;
  ctx.drawImage(thing, 0, 0);
  ctx.drawImage(badge, (thing.width - width) / 2, thing.height * 0.92 - height, width, height);
  return result;
}

export function bakeOnWheels(body, wheel, places) {
  const size = body.height * 0.85;
  const result = createCanvas(body.width, body.height + size * 0.5);
  const ctx = context(result);
  ctx.drawImage(body, 0, 0);
  for (const place of places) ctx.drawImage(wheel, body.width * place - size * 0.25, result.height - size, size, size);
  return trim(result);
}

export function bakeRim(shape, radius, colour) {
  const rim = withOutline(shape, radius, colour);
  const ctx = context(rim);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.drawImage(shape, radius, radius);
  return rim;
}

export function bakeEngraved(emoji, { line, fill, rim = INK, outline = 4, weight = 400, onlyBody = false }) {
  const character = emoji.replace(COLOUR_PRESENTATION, '');
  const canvas = drawGlyph(character, FONT.EMOJI_LINE, line, { weight });
  const backing = drawGlyph(character, FONT.EMOJI_LINE, line, { weight });
  const rgb = hexToRgb(fill);
  repaint(backing, (data, width, height) => {
    const inside = enclosedArea(alphaOf(data), width, height);
    for (let i = 0; i < inside.length; i += 1) {
      data.set(rgb, i * 4);
      data[i * 4 + 3] = inside[i] ? 255 : 0;
    }
  });
  context(backing).drawImage(canvas, 0, 0);
  if (onlyBody) repaint(backing, dropLoosePieces);
  return withOutline(trim(backing), outline, rim);
}

export function bakeText(character, { colour = '#ffffff', family = FONT.SANS, outline = 0 } = {}) {
  return withOutline(trim(drawGlyph(character, family, colour)), outline);
}

export function bakeGlow(size = 256) {
  const disc = bakeText('●', { family: FONT.SYMBOLS });
  const canvas = createCanvas(size, size);
  const ctx = context(canvas);
  for (let ring = 1; ring <= 40; ring += 1) {
    const reach = size * (1 - ring / 41) * 0.96;
    ctx.globalAlpha = 0.045;
    ctx.drawImage(disc, (size - reach) / 2, (size - reach) / 2, reach, reach);
  }
  return canvas;
}

export function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  return canvas;
}

export function context(canvas) {
  return canvas.getContext('2d', { willReadFrequently: true });
}

function drawGlyph(character, family, colour, { weight = 400, turn = 0 } = {}) {
  const canvas = createCanvas(DRAW_PX * 1.4 + MARGIN * 2, DRAW_PX * 1.4 + MARGIN * 2);
  const ctx = context(canvas);
  ctx.font = `${weight} ${DRAW_PX}px "${family}"`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(turn);
  ctx.fillText(character, 0, 0);
  ctx.resetTransform();
  return canvas;
}

function dropPixels(data, keeps) {
  for (let i = 0; i < data.length; i += 4) {
    if (!keeps(data[i], data[i + 1], data[i + 2])) data[i + 3] = 0;
  }
}

function mendLowerEdge(data, width, height) {
  for (const { x, from, to, edgeX, edgeY } of gapsBelow(alphaOf(data), width, height)) {
    const edge = (edgeY * width + edgeX) * 4;
    for (let y = from; y <= to; y += 1) data.copyWithin((y * width + x) * 4, edge, edge + 4);
  }
}

function dropLoosePieces(data, width, height) {
  const body = largestPiece(alphaOf(data), width, height);
  for (let i = 0; i < body.length; i += 1) {
    const x = i % width;
    const touchesBody = body[i] || (x > 0 && body[i - 1]) || (x < width - 1 && body[i + 1]) || body[i - width] || body[i + width];
    if (!touchesBody) data[i * 4 + 3] = 0;
  }
}

export function repaint(canvas, change) {
  const ctx = context(canvas);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  change(image.data, canvas.width, canvas.height);
  ctx.putImageData(image, 0, 0);
}

export function trim(canvas) {
  const { data } = context(canvas).getImageData(0, 0, canvas.width, canvas.height);
  const bounds = inkBounds(alphaOf(data), canvas.width, canvas.height);
  if (!bounds) throw new Error('A glyph is missing from its font');
  const result = createCanvas(bounds.width, bounds.height);
  context(result).drawImage(canvas, -bounds.left, -bounds.top);
  return result;
}

export function withOutline(canvas, radius, rim = INK) {
  if (radius === 0) return canvas;
  const result = createCanvas(canvas.width + radius * 2, canvas.height + radius * 2);
  const stamp = createCanvas(canvas.width, canvas.height);
  const stampCtx = context(stamp);
  stampCtx.drawImage(canvas, 0, 0);
  stampCtx.globalCompositeOperation = 'source-in';
  stampCtx.fillStyle = rim;
  stampCtx.fillRect(0, 0, stamp.width, stamp.height);
  const ctx = context(result);
  for (let step = 0; step < OUTLINE_STEPS; step += 1) {
    const angle = (step / OUTLINE_STEPS) * Math.PI * 2;
    ctx.drawImage(stamp, radius + Math.cos(angle) * radius, radius + Math.sin(angle) * radius);
  }
  ctx.drawImage(canvas, radius, radius);
  return result;
}

export function alphaOf(data) {
  const alpha = new Uint8Array(data.length / 4);
  for (let i = 0; i < alpha.length; i += 1) alpha[i] = data[i * 4 + 3];
  return alpha;
}
