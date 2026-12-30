import assert from 'node:assert/strict';
import test from 'node:test';
import { createFlow, flowTarget, spreadFlow, UNREACHED } from '../src/shared/flow.js';
import { cellAt, isSolid } from '../src/shared/grid.js';
import { openMap } from './field.js';

function follow(grid, flow, start) {
  const path = [start];
  for (let i = 0; i < 200; i += 1) {
    const next = flowTarget(grid, flow, path.at(-1).x, path.at(-1).y);
    if (!next) break;
    path.push(next);
  }
  return path;
}

test('a flow leads around a wall to its goal', () => {
  const { grid } = openMap({ walls: [[10, 0, 11, 17]] });
  const flow = createFlow(grid);
  spreadFlow(grid, flow, [{ x: 5, y: 5 }]);
  const path = follow(grid, flow, { x: 15, y: 5 });
  assert.ok(Math.hypot(path.at(-1).x - 5, path.at(-1).y - 5) < 1);
  assert.ok(path.some(({ y }) => y > 17));
  assert.ok(path.every(({ x, y }) => !isSolid(grid, x, y)));
});

test('a sealed room is not reached', () => {
  const { grid } = openMap({ walls: [[10, 0, 11, 20]] });
  const flow = createFlow(grid);
  spreadFlow(grid, flow, [{ x: 5, y: 5 }]);
  assert.equal(flow.costs[cellAt(grid, 15, 5)], UNREACHED);
});

test('a flow prefers a dry detour to wading', () => {
  const { grid } = openMap();
  for (let y = 5; y < 15; y += 0.5) for (let x = 8; x < 20; x += 0.5) grid.slow[cellAt(grid, x, y)] = 1;
  const flow = createFlow(grid);
  spreadFlow(grid, flow, [{ x: 5, y: 6 }]);
  const path = follow(grid, flow, { x: 22, y: 6 });
  assert.ok(path.filter(({ x, y }) => grid.slow[cellAt(grid, x, y)] === 1).length <= 1);
});

test('a flow stops at its reach', () => {
  const { grid } = openMap();
  const flow = createFlow(grid);
  spreadFlow(grid, flow, [{ x: 5, y: 10 }], 10);
  assert.equal(flow.costs[cellAt(grid, 30, 10)], UNREACHED);
  assert.notEqual(flow.costs[cellAt(grid, 12, 10)], UNREACHED);
});
