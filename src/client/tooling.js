import { bakeText, context, createCanvas } from './art/bake.js';
import { FONT } from './art/fonts.js';
import { hash } from '../shared/noise.js';

export const TONE = Object.freeze({
  GOLD: { base: '#bd9148', shine: '#f7dc97' },
  BRIGHT: { base: '#e6bd68', shine: '#fff0bd' },
  BRONZE: { base: '#7d5b30', shine: '#b98f4e' },
});

const PIXELS = 2;
const PRESS_DEPTH = 0.65 * PIXELS;
const PRESSED_EDGE = '#060302';
const LIT_EDGE = '#9a6a45';
const SPECKS = '.,*\'';
const AREA_PER_SPECK = 90;
const SANS_GLYPHS = /[\u0020-\u024f\u2042\u2055\u2056\u203b]/;

export function createTools() {
  const impressions = new Map();
  const impression = (glyph, colour) => {
    const key = glyph + colour;
    if (!impressions.has(key)) impressions.set(key, bakeText(glyph, { family: SANS_GLYPHS.test(glyph) ? FONT.SANS : FONT.SYMBOLS, colour }));
    return impressions.get(key);
  };

  const press = (ctx, { base, shine }, glyph, x, y, size, turn = 0) => {
    const { e, f } = ctx.getTransform();
    const chance = (salt) => hash(x + e + salt, y + f - salt);
    ctx.save();
    ctx.translate(x + (chance(1) - 0.5) * 0.5, y + (chance(2) - 0.5) * 0.5);
    ctx.rotate(turn + (chance(3) - 0.5) * 0.1);
    ctx.globalAlpha = 0.8 + chance(4) * 0.2;
    drawCentred(ctx, impression(glyph, base), size);
    ctx.globalAlpha = chance(5) ** 2 * 0.85;
    drawCentred(ctx, impression(glyph, shine), size);
    ctx.restore();
  };

  const tool = (width, height, draw) => {
    const gilding = createCanvas(width * PIXELS, height * PIXELS);
    const ctx = context(gilding);
    ctx.imageSmoothingQuality = 'high';
    ctx.scale(PIXELS, PIXELS);
    draw(ctx);
    const result = createCanvas(gilding.width, gilding.height);
    const resultCtx = context(result);
    resultCtx.drawImage(silhouette(gilding, PRESSED_EDGE), -PRESS_DEPTH, -PRESS_DEPTH);
    resultCtx.globalAlpha = 0.6;
    resultCtx.drawImage(silhouette(gilding, LIT_EDGE), PRESS_DEPTH, PRESS_DEPTH);
    resultCtx.globalAlpha = 1;
    wearOff(ctx, width, height);
    resultCtx.drawImage(gilding, 0, 0);
    return result;
  };

  const wearOff = (ctx, width, height) => {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < (width * height) / AREA_PER_SPECK; i += 1) {
      ctx.save();
      ctx.globalAlpha = 0.15 + hash(i, 13) * 0.4;
      ctx.translate(hash(i, 11) * width, hash(i, 12) * height);
      ctx.rotate(hash(i, 14) * Math.PI * 2);
      drawCentred(ctx, impression(SPECKS[i % SPECKS.length], '#000000'), 1 + hash(i, 15) * 1.8);
      ctx.restore();
    }
    ctx.restore();
  };

  const rule = (ctx, { base }, x, y, width, thickness) => ctx.drawImage(impression('■', base), x, y, width, thickness);

  return {
    impression,
    frame({ corner, edge, tone, rules = [], rolls = [], corners }) {
      const size = corner * 2 + edge;
      return tool(size, size, (ctx) => {
        for (let side = 0; side < 4; side += 1) {
          ctx.save();
          turnAbout(ctx, size, (side * Math.PI) / 2);
          for (const { inset, thickness, from = corner } of rules) rule(ctx, tone, from, inset, size - from * 2, thickness);
          for (const { inset, glyphs, size: stamp, turn } of rolls) {
            const step = edge / glyphs.length;
            glyphs.forEach((glyph, i) => press(ctx, tone, glyph, corner + (i + 0.5) * step, inset, stamp, turn));
          }
          ctx.restore();
        }
        for (const [flipX, flipY] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          ctx.save();
          ctx.translate(size / 2, size / 2);
          ctx.scale(flipX, flipY);
          ctx.translate(-size / 2, -size / 2);
          for (const { glyph, x, y = x, size: stamp, turn } of corners) press(ctx, tone, glyph, x, y, stamp, turn);
          ctx.restore();
        }
      });
    },
    column({ width, step, glyphs, size, tone, turn }) {
      return tool(width, step * glyphs.length, (ctx) => {
        glyphs.forEach((glyph, i) => press(ctx, tone, glyph, width / 2, (i + 0.5) * step, size, turn));
      });
    },
    row({ height, step, glyphs, size, tone, turn }) {
      return tool(step * glyphs.length, height, (ctx) => {
        glyphs.forEach((glyph, i) => press(ctx, tone, glyph, (i + 0.5) * step, height / 2, size, turn));
      });
    },
    garland({ width, height, centre, side, tone }) {
      return tool(width, height, (ctx) => {
        press(ctx, tone, centre.glyph, width / 2, height / 2, centre.size, centre.turn);
        for (const flip of [1, -1]) {
          ctx.save();
          ctx.translate(width / 2, height / 2);
          ctx.scale(flip, 1);
          for (const { glyph, away, size, turn } of side) press(ctx, tone, glyph, away, 0, size, turn);
          ctx.restore();
        }
      });
    },
    wreath({ width, height, rings, tone }) {
      return tool(width, height, (ctx) => {
        for (const { glyphs, count, inset, size, turn = 0, keystone } of rings) {
          evenlyAround(width / 2 - inset, height / 2 - inset, count).forEach(({ x, y, outward }, i) => {
            const flip = i > count / 2 ? -1 : 1;
            ctx.save();
            ctx.translate(width / 2 + x, height / 2 + y);
            ctx.scale(flip, 1);
            if (keystone && i % (count / 2) === 0) press(ctx, tone, keystone.glyph, 0, 0, keystone.size);
            else press(ctx, tone, glyphs[i % glyphs.length], 0, 0, size, Math.atan2(Math.sin(outward), Math.cos(outward) * flip) + turn);
            ctx.restore();
          });
        }
      });
    },
  };
}

export function drawCentred(ctx, image, size) {
  const scale = size / Math.max(image.width, image.height);
  ctx.drawImage(image, (-image.width * scale) / 2, (-image.height * scale) / 2, image.width * scale, image.height * scale);
}

function evenlyAround(radiusX, radiusY, count) {
  const steps = 720;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (i / steps) * Math.PI * 2 - Math.PI / 2;
    return { x: Math.cos(angle) * radiusX, y: Math.sin(angle) * radiusY, outward: Math.atan2(Math.sin(angle) * radiusX, Math.cos(angle) * radiusY) };
  });
  const travelled = [0];
  for (let i = 1; i <= steps; i += 1) travelled.push(travelled[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  return Array.from({ length: count }, (_, i) => points[travelled.findIndex((distance) => distance >= (i / count) * travelled[steps])]);
}

function turnAbout(ctx, size, angle) {
  ctx.translate(size / 2, size / 2);
  ctx.rotate(angle);
  ctx.translate(-size / 2, -size / 2);
}

function silhouette(canvas, colour) {
  const result = createCanvas(canvas.width, canvas.height);
  const ctx = context(result);
  ctx.drawImage(canvas, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, result.width, result.height);
  return result;
}
