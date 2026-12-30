import { CAVE } from './cave.js';
import { cellCentre } from './grid.js';
import { TOUGHEST } from './flow.js';
import { hash, noise } from './noise.js';
import { isInside, MARK } from './plan.js';
import { REFUGE } from './refuge.js';
import { PAGE_END, roadX, SHORE } from './road.js';

const THICKNESS = Object.freeze({ border: 2, refuge: 3.4, ragged: 1.6 });
const ROAD_GAP = 6.5;
const SPACING = 1.5;

// Trees too old for any axe or fire close both lands in. The only gap at the border is the road the hero came by.
export function isWildwood(x, y) {
  const ragged = noise(x * 0.4, y * 0.4 + 9) * THICKNESS.ragged;
  if (y >= PAGE_END) {
    const { right, bottom } = REFUGE;
    return Math.min(x, right - x, y - PAGE_END, bottom - y) < THICKNESS.refuge + ragged;
  }
  if (y > SHORE + 1 || isInside(CAVE, x, y)) return false;
  const fromShore = Math.abs(x - roadX(y)) < ROAD_GAP ? Infinity : SHORE - y;
  return Math.min(x, y, fromShore) < THICKNESS.border + ragged;
}

export function closeOff(grid) {
  for (let cell = 0; cell < grid.solid.length; cell += 1) {
    const { x, y } = cellCentre(grid, cell);
    if (!isWildwood(x, y)) continue;
    grid.solid[cell] += 1;
    grid.tough[cell] += TOUGHEST + 1;
  }
}

export function ancientTrees({ left, top, right, bottom }) {
  const trees = [];
  for (let row = 0; row < (bottom - top) / SPACING; row += 1) {
    for (let column = 0; column < (right - left) / SPACING; column += 1) {
      const x = left + (column + 0.2 + hash(column + 3, row + top) * 0.6) * SPACING;
      const y = top + (row + 0.2 + hash(row + 5, column + top) * 0.6) * SPACING;
      if (isWildwood(x, y)) trees.push({ kind: 'ancientTree', x, y, size: 0.85 + hash(column, row + 40) * 0.4 });
    }
  }
  return trees;
}

export function wildwoodPlace(land) {
  const rows = Array.from({ length: land.bottom - land.top }, (_, down) => (
    Array.from({ length: land.right - land.left }, (__, across) => (isWildwood(land.left + across + 0.5, land.top + down + 0.5) ? MARK.TILE : MARK.OUTSIDE)).join('')
  ));
  return Object.freeze({ name: 'wildwood', plan: { left: land.left, top: land.top, rows }, room: 0, props: ancientTrees(land), sentries: [], chambers: [] });
}
