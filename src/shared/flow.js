import { cellAt, cellCentre } from './grid.js';

const STRAIGHT = 2;
const DIAGONAL = 3;
const SLOW_FACTOR = 2;
export const TOUGHEST = 120;
const BUCKETS = DIAGONAL * SLOW_FACTOR + TOUGHEST + 1;
const LOOK_AHEAD = 3;
export const UNREACHED = 65535;

const STEPS = Object.freeze([
  [1, 0, STRAIGHT], [-1, 0, STRAIGHT], [0, 1, STRAIGHT], [0, -1, STRAIGHT],
  [1, 1, DIAGONAL], [1, -1, DIAGONAL], [-1, 1, DIAGONAL], [-1, -1, DIAGONAL],
]);

export function createFlow(grid, { breaches = false } = {}) {
  return { breaches, costs: new Uint16Array(grid.solid.length).fill(UNREACHED) };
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
        const reached = cost + step * pace + (grid.solid[next] === 0 ? 0 : grid.tough[next]);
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
    cell = next;
    moved = true;
  }
  return moved ? cellCentre(grid, cell) : null;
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

function forEachNeighbour({ columns, rows, solid, tough }, { breaches }, cell, visit) {
  const column = cell % columns;
  const row = (cell - column) / columns;
  for (let i = 0; i < STEPS.length; i += 1) {
    const [dx, dy, step] = STEPS[i];
    const nextColumn = column + dx;
    const nextRow = row + dy;
    if (nextColumn < 0 || nextRow < 0 || nextColumn >= columns || nextRow >= rows) continue;
    const next = nextRow * columns + nextColumn;
    if (solid[next] !== 0 && !(breaches && tough[next] > 0 && tough[next] <= TOUGHEST)) continue;
    if (dx !== 0 && dy !== 0 && (solid[row * columns + nextColumn] !== 0 || solid[nextRow * columns + column] !== 0)) continue;
    visit(next, step);
  }
}
