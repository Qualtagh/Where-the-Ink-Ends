import { bakeText, context, createCanvas } from './art/bake.js';
import { FONT } from './art/fonts.js';
import { hash } from '../shared/noise.js';

const GOLD = '#c9a25a';
const BRIGHT_GOLD = '#f3d58c';
const BRONZE = '#8a6636';
const PARCHMENT = '#ead9b5';
const LEATHER_SIZE = 384;
const LEATHER_LETTERS = '§¶&@ßþðæ¥ƒ';
const LEATHER_LETTER_COUNT = 90;

export function dressPage() {
  const style = document.documentElement.style;
  const images = {
    '--leather': bakeLeather(),
    '--sheet-frame': bakeFrame({ size: 240, corner: '🙣', cornerSize: 56, lines: [[8, 6], [20, 2]], bead: '◆', colour: GOLD }),
    '--portrait-frame': bakeFrame({ size: 120, corner: '❖', cornerSize: 24, lines: [[9, 5]], colour: BRONZE }),
    '--playing-frame': bakeFrame({ size: 120, corner: '❖', cornerSize: 32, lines: [[9, 7], [20, 2]], colour: BRIGHT_GOLD }),
    '--cell-frame': bakeFrame({ size: 96, corner: '◆', cornerSize: 12, lines: [[4, 3]], colour: BRONZE }),
    '--worn-frame': bakeFrame({ size: 96, corner: '◆', cornerSize: 16, lines: [[4, 4]], colour: BRIGHT_GOLD }),
  };
  for (const [name, canvas] of Object.entries(images)) style.setProperty(name, `url(${canvas.toDataURL()})`);
}

function bakeFrame({ size, corner, cornerSize, lines, bead, colour }) {
  const canvas = createCanvas(size, size);
  const ctx = context(canvas);
  const block = symbol('■', colour);
  const ornament = symbol(corner, colour);
  const jewel = bead ? symbol(bead, colour) : null;
  const clearCorner = cornerSize * 0.8;
  for (let side = 0; side < 4; side += 1) {
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate((side * Math.PI) / 2);
    ctx.translate(-size / 2, -size / 2);
    for (const [inset, thickness] of lines) ctx.drawImage(block, clearCorner, inset, size - clearCorner * 2, thickness);
    if (jewel) drawCentred(ctx, jewel, size / 2, lines[0][0] + lines[0][1] / 2, 18);
    ctx.restore();
  }
  for (const [flipX, flipY] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.scale(flipX, flipY);
    drawCentred(ctx, ornament, cornerSize / 2 + 2 - size / 2, cornerSize / 2 + 2 - size / 2, cornerSize);
    ctx.restore();
  }
  return canvas;
}

function bakeLeather() {
  const canvas = createCanvas(LEATHER_SIZE, LEATHER_SIZE);
  const ctx = context(canvas);
  const letters = [...LEATHER_LETTERS].map((letter) => bakeText(letter, { colour: PARCHMENT }));
  for (let i = 0; i < LEATHER_LETTER_COUNT; i += 1) {
    const x = hash(i, 1) * LEATHER_SIZE;
    const y = hash(i, 2) * LEATHER_SIZE;
    const turn = hash(i, 3) * Math.PI * 2;
    ctx.globalAlpha = 0.02 + hash(i, 4) * 0.035;
    for (const shiftX of [-LEATHER_SIZE, 0, LEATHER_SIZE]) {
      for (const shiftY of [-LEATHER_SIZE, 0, LEATHER_SIZE]) {
        ctx.save();
        ctx.translate(x + shiftX, y + shiftY);
        ctx.rotate(turn);
        drawCentred(ctx, letters[i % letters.length], 0, 0, 20 + hash(i, 5) * 26);
        ctx.restore();
      }
    }
  }
  return canvas;
}

function symbol(character, colour) {
  return bakeText(character, { family: FONT.SYMBOLS, colour });
}

function drawCentred(ctx, image, x, y, size) {
  const scale = size / Math.max(image.width, image.height);
  ctx.drawImage(image, x - (image.width * scale) / 2, y - (image.height * scale) / 2, image.width * scale, image.height * scale);
}
