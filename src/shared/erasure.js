import { EVENT } from './commands.js';
import { TOUGHEST } from './flow.js';
import { CELL, cellAt, cellCentre, isErased } from './grid.js';
import { eraseProps } from './props.js';
import { isBehind, isUnwritten, PAGE_END, ROAD_END, SHORE } from './road.js';

const PACE = 5;
const KEEPS_AWAY = 2.6;

export const FRONT = Object.freeze({ start: ROAD_END + 2, end: SHORE + 1 });

export function eraseUnwritten(grid) {
  blankOut(grid, SHORE, PAGE_END, isUnwritten);
}

// The blank never catches anyone: it waits a few steps behind the last of the party.
export function advanceFront(world, dt) {
  if (world.front <= FRONT.end) return;
  const last = Math.max(...world.party.map(({ y }) => y));
  const next = Math.max(FRONT.end, last + KEEPS_AWAY, world.front - PACE * dt);
  if (next >= world.front) return;
  const cells = blankBehind(world.map.grid, next, world.front);
  world.front = next;
  if (cells.length === 0) return;
  eraseProps(world, ({ x, y }) => isBehind(next, x, y));
  world.drops = world.drops.filter(({ x, y }) => !isBehind(next, x, y));
  world.events.push({ type: EVENT.ERASED, cells });
}

export function blankBehind(grid, front, from = PAGE_END) {
  return blankOut(grid, front, from, (x, y) => isBehind(front, x, y));
}

const RAGGED_ROWS = 2;

function blankOut(grid, top, bottom, isGone) {
  const erased = [];
  const first = cellAt(grid, 0, top - RAGGED_ROWS);
  const last = Math.min(grid.solid.length, cellAt(grid, 0, Math.min(PAGE_END - CELL, bottom + RAGGED_ROWS)) + grid.columns);
  for (let cell = first; cell < last; cell += 1) {
    if (isErased(grid, cell)) continue;
    const { x, y } = cellCentre(grid, cell);
    if (!isGone(x, y)) continue;
    grid.blank[cell] += 1;
    grid.solid[cell] += 1;
    grid.tough[cell] += TOUGHEST + 1;
    erased.push({ x, y });
  }
  return erased;
}
