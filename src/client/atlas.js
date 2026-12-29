import { Texture } from '/node_modules/pixi.js/dist/pixi.mjs';
import { FONT, ROLE, VERB } from '../shared/constants.js';

export const ATLAS_BAKE_PX = 128;

export async function bakeAtlas(catalog) {
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const bakePx = Math.ceil(ATLAS_BAKE_PX * dpr);
  const sample = catalog.map((glyph) => glyph.character).join('');
  await Promise.all([
    document.fonts.load(`${bakePx}px "${FONT.SANS}"`),
    document.fonts.load(`${bakePx}px "${FONT.SYMBOLS}"`),
    document.fonts.load(`${bakePx}px "${FONT.EMOJI}"`, sample),
  ]);

  const textures = {};
  for (const glyph of catalog) {
    textures[glyph.id] = rasterize(glyph, bakePx, dpr);
  }
  return textures;
}

function rasterize(glyph, bakePx, dpr) {
  const family = fontFor(glyph);
  const canvas = document.createElement('canvas');
  const measure = canvas.getContext('2d');
  measure.font = `${bakePx}px "${family}"`;
  const metrics = measure.measureText(glyph.character);
  const textWidth = Math.ceil(
    (metrics.actualBoundingBoxLeft ?? 0) + (metrics.actualBoundingBoxRight ?? metrics.width),
  );
  const textHeight = Math.ceil(
    (metrics.actualBoundingBoxAscent ?? bakePx) + (metrics.actualBoundingBoxDescent ?? bakePx * 0.25),
  );
  const contourPx = glyph.contour ? Math.max(2, Math.round(bakePx * 0.022)) : 0;
  const pad = Math.ceil(bakePx * 0.28) + contourPx;
  canvas.width = Math.max(bakePx, textWidth) + pad * 2;
  canvas.height = Math.max(bakePx, textHeight) + pad * 2;

  const ctx = canvas.getContext('2d');
  ctx.font = `${bakePx}px "${family}"`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = inkFor(glyph);
  ctx.fillText(glyph.character, canvas.width / 2, canvas.height / 2);
  if (contourPx > 0) paintContour(canvas, contourPx);

  const texture = Texture.from({ resource: canvas, resolution: dpr }, true);
  texture.source.resolution = dpr;
  texture.source.scaleMode = 'linear';
  texture.source.autoGenerateMipmaps = false;
  return texture;
}

function fontFor(glyph) {
  const code = glyph.character.codePointAt(0);
  if (code <= 0x7f) return FONT.SANS;
  if (code >= 0x2500 && code <= 0x257f) return FONT.SYMBOLS;
  if (code >= 0x25a0 && code <= 0x25ff) return FONT.SYMBOLS;
  return FONT.EMOJI;
}

function inkFor(glyph) {
  if (glyph.role === ROLE.TERRAIN) return '#9a8464';
  if (glyph.role === ROLE.EFFECT && glyph.verb === VERB.BEAM) return '#ffffff';
  if (glyph.role === ROLE.EFFECT && glyph.verb === VERB.WATER) return '#f3fbff';
  return '#5c4a32';
}

function paintContour(canvas, radius) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  const source = ctx.getImageData(0, 0, width, height);
  const outline = ctx.createImageData(width, height);
  for (let i = 0; i < source.data.length; i += 4) {
    if (source.data[i + 3] < 28) continue;
    outline.data[i] = 61;
    outline.data[i + 1] = 44;
    outline.data[i + 2] = 30;
    outline.data[i + 3] = 230;
  }
  const stamp = document.createElement('canvas');
  stamp.width = width;
  stamp.height = height;
  stamp.getContext('2d').putImageData(outline, 0, 0);

  const glyph = document.createElement('canvas');
  glyph.width = width;
  glyph.height = height;
  glyph.getContext('2d').putImageData(source, 0, 0);

  ctx.clearRect(0, 0, width, height);
  const radiusSq = radius * radius;
  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      if (dx === 0 && dy === 0) continue;
      if (dx * dx + dy * dy > radiusSq) continue;
      ctx.drawImage(stamp, dx, dy);
    }
  }
  ctx.drawImage(glyph, 0, 0);
}
