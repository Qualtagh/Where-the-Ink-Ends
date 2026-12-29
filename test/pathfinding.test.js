import assert from 'node:assert/strict';
import test from 'node:test';
import { ACTOR_RADIUS, blockedAt } from '../src/shared/combat.js';
import { QUEST } from '../src/shared/constants.js';
import { GLYPH, glyphById } from '../src/shared/glyphs.js';
import { createWalkNav, findRoute, PATH_CELL } from '../src/shared/pathfinding.js';

test('a route around a solid tree reaches the far side', () => {
  const tree = solidTree(8, 5);
  const world = field([tree]);
  const route = findRoute(world, { x: 4, y: 5 }, { x: 12, y: 5 });
  assert.ok(route.length >= 1);
  const end = route[route.length - 1];
  assert.ok(Math.hypot(end.x - 12, end.y - 5) < 0.4);
  assert.equal(route.some((point) => blockedAt(world, point.x, point.y)), false);
});

test('walk cells keep unit-radius clearance from solids', () => {
  const tree = solidTree(8, 5);
  const world = field([tree]);
  const nav = createWalkNav(world);
  const reach = tree.size / 2 + ACTOR_RADIUS;
  for (let iy = 0; iy < nav.rows; iy += 1) {
    for (let ix = 0; ix < nav.cols; ix += 1) {
      if (nav.matrix[iy][ix] !== 0) continue;
      const x = (ix + 0.5) * PATH_CELL;
      const y = (iy + 0.5) * PATH_CELL;
      assert.ok(Math.hypot(x - tree.x, y - tree.y) > reach - 1e-9);
    }
  }
});

test('an open route stays on the straight line to the goal', () => {
  const world = field([]);
  const from = { x: 3.2, y: 4.7 };
  const to = { x: 9.4, y: 4.7 };
  const route = findRoute(world, from, to);
  assert.equal(route.length, 1);
  assert.equal(route[0].x, to.x);
  assert.equal(route[0].y, to.y);
});

function field(terrain) {
  return {
    width: 32,
    height: 18,
    terrain,
    entities: [],
    selectedId: 'hero',
    heroId: 'hero',
    kills: 0,
    quest: QUEST.TAKE_KEY,
    aim: 0,
    projectiles: [],
    strokes: [],
  };
}

function solidTree(x, y) {
  return {
    id: 'tree',
    glyphId: GLYPH.TREE_LARGE,
    x,
    y,
    size: glyphById(GLYPH.TREE_LARGE).size,
  };
}
