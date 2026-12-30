import { cellAt, cellCentre, coolLine, isHot } from './grid.js';

const STRAIGHT = 2;
const DIAGONAL = 3;
const SLOW_FACTOR = 2;
export const TOUGHEST = 120;
const BUCKETS = DIAGONAL * SLOW_FACTOR + TOUGHEST + 1;
const HEAT_COST = 20;
const LOOK_AHEAD = 3;
export const UNREACHED = 65535;

const STEPS = Object.freeze([
  [1, 0, STRAIGHT], [-1, 0, STRAIGHT], [0, 1, STRAIGHT], [0, -1, STRAIGHT],
  [1, 1, DIAGONAL], [1, -1, DIAGONAL], [-1, 1, DIAGONAL], [-1, -1, DIAGONAL],
]);

const OPEN_GROUND = Object.freeze({ breaches: false, wary: false });

export function createFlow(grid, { breaches = false, wary = false } = {}) {
  return { breaches, wary, costs: new Uint16Array(grid.solid.length).fill(UNREACHED) };
}

export function spreadFlow(grid, flow, goals, reach = Infinity) {
  const { costs } = flow;
  costs.fill(UNREACHED);
  const limit = Math.min(UNREACHED - 1, (reach / 0.5) * STRAIGHT);
  const buckets = Array.from({ length: BUCKETS }, () => []);
  let waiting = 0;
  for (const goal of goals) {
    const cell = cellAt(grid, goal.x, goal.y);
    costs[cell] = 0;
    buckets[0].push(cell);
    waiting += 1;
  }
  for (let cost = 0; waiting > 0 && cost <= limit; cost += 1) {
    const bucket = buckets[cost % BUCKETS];
    while (bucket.length > 0) {
      const cell = bucket.pop();
      waiting -= 1;
      if (costs[cell] !== cost) continue;
      const pace = grid.slow[cell] === 1 ? SLOW_FACTOR : 1;
      forEachNeighbour(grid, flow, cell, (next, step) => {
        const reached = cost + step * pace + (grid.solid[next] === 0 ? 0 : grid.tough[next]) + (flow.wary && grid.hot[next] !== 0 ? HEAT_COST : 0);
        if (reached >= costs[next]) return;
        costs[next] = reached;
        buckets[reached % BUCKETS].push(next);
        waiting += 1;
      });
    }
  }
}

export function flowTarget(grid, flow, x, y) {
  let cell = cellAt(grid, x, y);
  let moved = false;
  for (let i = 0; i < LOOK_AHEAD; i += 1) {
    const next = cheapestNeighbour(grid, flow, cell);
    if (next === cell) break;
    if (flow.wary && !isHot(grid, x, y)) {
      if (grid.hot[next] !== 0) return moved ? cellCentre(grid, cell) : { x, y };
      const { x: nextX, y: nextY } = cellCentre(grid, next);
      if (moved && !coolLine(grid, x, y, nextX, nextY)) break;
    }
    cell = next;
    moved = true;
  }
  return moved ? cellCentre(grid, cell) : null;
}

export function pathToCool(grid, x, y) {
  const start = cellAt(grid, x, y);
  const cameFrom = new Map([[start, null]]);
  for (const cell of cameFrom.keys()) {
    if (grid.hot[cell] === 0 && grid.solid[cell] === 0) return pathBack(grid, cameFrom, cell);
    forEachNeighbour(grid, OPEN_GROUND, cell, (next) => {
      if (!cameFrom.has(next)) cameFrom.set(next, cell);
    });
  }
  return [];
}

function pathBack(grid, cameFrom, end) {
  const path = [];
  for (let cell = end; cameFrom.get(cell) !== null; cell = cameFrom.get(cell)) path.unshift(cellCentre(grid, cell));
  return path;
}

export function barrierAhead(grid, flow, x, y) {
  let cell = cellAt(grid, x, y);
  for (let i = 0; i < LOOK_AHEAD; i += 1) {
    cell = cheapestNeighbour(grid, flow, cell);
    if (grid.solid[cell] !== 0) return cell;
  }
  return null;
}

function cheapestNeighbour(grid, flow, cell) {
  const { costs } = flow;
  let best = cell;
  forEachNeighbour(grid, flow, cell, (next) => {
    if (costs[next] < costs[best]) best = next;
  });
  return best;
}

function forEachNeighbour({ columns, rows, solid, tough, hot }, { breaches, wary }, cell, visit) {
  const column = cell % columns;
  const row = (cell - column) / columns;
  for (let i = 0; i < STEPS.length; i += 1) {
    const [dx, dy, step] = STEPS[i];
    const nextColumn = column + dx;
    const nextRow = row + dy;
    if (nextColumn < 0 || nextRow < 0 || nextColumn >= columns || nextRow >= rows) continue;
    const next = nextRow * columns + nextColumn;
    if (solid[next] !== 0 && !(breaches && tough[next] > 0 && tough[next] <= TOUGHEST)) continue;
    if (dx !== 0 && dy !== 0) {
      const beside = row * columns + nextColumn;
      const below = nextRow * columns + column;
      if (solid[beside] !== 0 || solid[below] !== 0) continue;
      if (wary && (hot[beside] !== 0 || hot[below] !== 0)) continue;
    }
    visit(next, step);
  }
}
