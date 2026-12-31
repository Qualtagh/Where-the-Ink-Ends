import { context, createCanvas } from './art/bake.js';
import { hash } from '../shared/noise.js';
import { createTools, drawCentred, TONE } from './tooling.js';

const LEATHER_SIZE = 384;
const PORES = Object.freeze(['~', '(', 'v', 's', 'c', ',']);
const PORE_COUNT = 5200;

export function dressPage() {
  const tools = createTools();
  const images = {
    leather: bakeLeather(tools),
    'spine-frame': tools.frame({
      corner: 22, edge: 88, tone: TONE.GOLD,
      rules: [{ inset: 1.5, thickness: 1.2 }, { inset: 15.5, thickness: 0.8 }],
      rolls: [{ inset: 9, size: 12, glyphs: ['❧', '⁕', '❧', '⁕', '❧', '⁕'] }],
      corners: [{ glyph: '🙣', x: 12, size: 21 }],
    }),
    'cover-frame': tools.frame({
      corner: 74, edge: 144, tone: TONE.GOLD,
      rules: [{ inset: 2, thickness: 2, from: 8 }, { inset: 20, thickness: 1 }, { inset: 37, thickness: 1 }],
      rolls: [
        { inset: 11.5, size: 14.5, glyphs: ['&', '❦', '§', '❦', '&', '❦', '¶', '❦'] },
        { inset: 28.5, size: 11, glyphs: ['🙞', '⁕', '🙞', '⁕', '🙞', '⁕', '🙞', '⁕'] },
      ],
      corners: [
        { glyph: '🙣', x: 34, size: 58 },
        { glyph: '❖', x: 67, y: 11.5, size: 12 }, { glyph: '❖', x: 11.5, y: 67, size: 12 },
        { glyph: '✤', x: 67, y: 28.5, size: 11 }, { glyph: '✤', x: 28.5, y: 67, size: 11 },
      ],
    }),
    'portrait-ring': tools.wreath({
      width: 84, height: 84, tone: TONE.BRONZE, rings: [{ glyphs: ['✦', '⁕'], count: 36, inset: 5, size: 6 }],
    }),
    'playing-ring': tools.wreath({
      width: 84, height: 84, tone: TONE.BRIGHT, rings: [{ glyphs: ['✤', '✦'], count: 24, inset: 5, size: 10 }],
    }),
    'quick-ring': tools.wreath({
      width: 50, height: 50, tone: TONE.BRONZE, rings: [{ glyphs: ['⬥'], count: 24, inset: 3, size: 5 }],
    }),
    'worn-ring': tools.wreath({
      width: 50, height: 50, tone: TONE.BRIGHT, rings: [{ glyphs: ['✦'], count: 20, inset: 3, size: 7 }],
    }),
    'chart-ring': tools.wreath({
      width: 200, height: 200, tone: TONE.GOLD,
      rings: [{ glyphs: ['❧', '✤'], count: 40, inset: 9, size: 14, turn: Math.PI / 2 }],
    }),
    'crest-ring': tools.wreath({
      width: 320, height: 116, tone: TONE.GOLD, rings: [{ glyphs: ['❧', '⁕'], count: 56, inset: 8, size: 12, turn: Math.PI / 2 }],
    }),
    'cell-frame': tools.frame({
      corner: 8, edge: 28, tone: TONE.BRONZE,
      rules: [{ inset: 1.5, thickness: 0.8 }],
      corners: [{ glyph: '⬥', x: 3.5, size: 5 }],
    }),
    'worn-frame': tools.frame({
      corner: 8, edge: 28, tone: TONE.BRIGHT,
      rules: [{ inset: 1.5, thickness: 1.6 }],
      corners: [{ glyph: '✤', x: 4.5, size: 9 }],
    }),
    band: tools.column({ width: 16, step: 13, size: 10, glyphs: ['❖', '⁕', '❖', '⁕'], tone: TONE.GOLD }),
    hinge: tools.column({ width: 20, step: 17, size: 15, glyphs: ['❦', '✤'], tone: TONE.GOLD }),
    garland: tools.garland({
      width: 440, height: 20, tone: TONE.GOLD, centre: { glyph: '❦', size: 17 },
      side: [
        { glyph: '🙞', away: 26, size: 24 }, { glyph: '✤', away: 48, size: 9 }, { glyph: '🙞', away: 70, size: 24 },
        { glyph: '⁕', away: 91, size: 8 }, { glyph: '⁕', away: 104, size: 7 }, { glyph: '⁕', away: 116, size: 6 }, { glyph: '⁕', away: 127, size: 5 },
      ],
    }),
    sprig: tools.garland({
      width: 120, height: 20, tone: TONE.GOLD, centre: { glyph: '✤', size: 11 },
      side: [{ glyph: '🙞', away: 23, size: 24 }, { glyph: '⁕', away: 43, size: 7 }],
    }),
    medallion: tools.wreath({
      width: 200, height: 290, tone: TONE.GOLD,
      rings: [
        { glyphs: ['❧', '✤'], count: 44, inset: 13, size: 20, turn: Math.PI / 2, keystone: { glyph: '❦', size: 26 } },
        { glyphs: ['⁕'], count: 60, inset: 29, size: 5 },
      ],
    }),
  };
  for (const [name, canvas] of Object.entries(images)) document.documentElement.style.setProperty(`--${name}`, `url(${canvas.toDataURL()})`);
}

function bakeLeather({ impression }) {
  const canvas = createCanvas(LEATHER_SIZE, LEATHER_SIZE);
  const ctx = context(canvas);
  for (let i = 0; i < PORE_COUNT; i += 1) {
    const image = impression(PORES[i % PORES.length], i % 3 === 0 ? '#c08a5c' : '#000000');
    const size = 3 + hash(i, 5) * 5;
    ctx.globalAlpha = i % 3 === 0 ? 0.1 : 0.22;
    ctx.setTransform(1, 0, 0, 1, hash(i, 1) * LEATHER_SIZE, hash(i, 2) * LEATHER_SIZE);
    ctx.rotate(hash(i, 3) * Math.PI * 2);
    drawCentred(ctx, image, size);
  }
  return canvas;
}
