import { Texture } from '/node_modules/pixi.js/dist/pixi.mjs';
import { FONT, ROLE } from '../shared/constants.js';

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
  const pad = Math.ceil(bakePx * 0.28);
  canvas.width = Math.max(bakePx, textWidth) + pad * 2;
  canvas.height = Math.max(bakePx, textHeight) + pad * 2;

  const ctx = canvas.getContext('2d');
  ctx.font = `${bakePx}px "${family}"`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = inkFor(glyph);
  ctx.fillText(glyph.character, canvas.width / 2, canvas.height / 2);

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
  return '#5c4a32';
}
