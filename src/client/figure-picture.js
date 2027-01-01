import { context } from './art/bake.js';
import { imageOf } from './icons.js';

const MARGIN = 20;

export function drawFigure(canvas, parts, pictureOf = imageOf) {
  const pieces = parts.map((part) => {
    const image = pictureOf(part.name);
    return { ...part, image, width: (image.width / image.height) * part.height };
  });
  const left = Math.min(...pieces.map(({ x, width }) => x - width / 2));
  const right = Math.max(...pieces.map(({ x, width }) => x + width / 2));
  const top = Math.min(...pieces.map(({ y, height }) => y - height));
  const bottom = Math.max(...pieces.map(({ y }) => y));
  const room = { width: canvas.width - MARGIN * 2, height: canvas.height - MARGIN * 2 };
  const scale = Math.min(room.width / (right - left), room.height / (bottom - top));
  const ctx = context(canvas);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(scale, scale);
  ctx.translate(-(left + right) / 2, -(top + bottom) / 2);
  for (const { image, x, y, width, height, mirrored } of pieces) {
    ctx.save();
    ctx.translate(x, y);
    if (mirrored) ctx.scale(-1, 1);
    ctx.drawImage(image, -width / 2, -height, width, height);
    ctx.restore();
  }
  ctx.restore();
}
