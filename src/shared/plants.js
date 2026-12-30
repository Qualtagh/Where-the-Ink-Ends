import { hash } from './noise.js';
import { TERRAIN } from './terrain.js';

const SPACING = 1.7;

export function scatterPlants({ left, top, right, bottom }, plantFor) {
  const plants = [];
  for (let row = 0; row < (bottom - top) / SPACING; row += 1) {
    for (let column = 0; column < (right - left) / SPACING; column += 1) {
      const x = left + (column + hash(column, row)) * SPACING;
      const y = top + (row + hash(row, column + 50)) * SPACING;
      const kind = plantFor(x, y, hash(column + 9, row + 7));
      if (kind) plants.push({ kind, x, y, size: 0.8 + hash(column, row + 90) * 0.45 });
    }
  }
  return plants;
}

export function wildPlant(ground, roll) {
  if (ground === TERRAIN.FOREST) {
    if (roll < 0.42) return 'pine';
    if (roll < 0.62) return 'oak';
    if (roll < 0.7) return 'mushroom';
    return roll < 0.8 ? 'fern' : null;
  }
  if (roll < 0.05) return 'oak';
  return roll < 0.13 ? 'herb' : null;
}
