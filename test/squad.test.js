import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND } from '../src/shared/commands.js';
import { FACTION, ORDER, QUEST, STATUS, STRATEGY } from '../src/shared/constants.js';
import { GLYPH } from '../src/shared/glyphs.js';
import {
  applySquad,
  LEASH_DISTANCE,
  REJOIN_DISTANCE,
} from '../src/shared/squad.js';

test('an ally on follow moves toward the hero', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 8, 5, FACTION.PLAYER, 5),
    actor('ally', GLYPH.ALLY_SCOUT, 4, 5, FACTION.PLAYER, 4),
  ]);
  const before = entity(world, 'ally').x;
  applySquad(world, 0.25, []);
  assert.ok(entity(world, 'ally').x > before);
});

test('order move sends an ally toward the point', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 4, 5, FACTION.PLAYER, 5),
    actor('ally', GLYPH.ALLY_GUARD, 4, 6, FACTION.PLAYER, 4),
  ]);
  applySquad(world, 0.25, [{ type: COMMAND.ORDER, id: 'ally', x: 10, y: 6 }]);
  assert.ok(entity(world, 'ally').x > 4);
});

test('select changes selectedId', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 4, 5, FACTION.PLAYER, 5),
    actor('ally', GLYPH.ALLY_SCOUT, 3, 5, FACTION.PLAYER, 4),
  ]);
  applySquad(world, 1 / 60, [{ type: COMMAND.SELECT, id: 'ally' }]);
  assert.equal(world.selectedId, 'ally');
});

test('hero aim does not swing a following ally around the hero', () => {
  const east = followWorld(0);
  const west = followWorld(Math.PI);
  for (let i = 0; i < 12; i += 1) {
    applySquad(east, 0.1, []);
    applySquad(west, 0.1, []);
  }
  const eastAlly = entity(east, 'ally');
  const westAlly = entity(west, 'ally');
  assert.ok(Math.hypot(eastAlly.x - westAlly.x, eastAlly.y - westAlly.y) < 0.05);
});

test('a patrolling ally stays near the hero', () => {
  const hero = actor('hero', GLYPH.HERO, 8, 5, FACTION.PLAYER, 5);
  const ally = actor('ally', GLYPH.ALLY_GUARD, 8.2, 7.4, FACTION.PLAYER, 4);
  ally.strategy = STRATEGY.PATROL;
  ally.slot = 1;
  const world = arena([hero, ally]);
  for (let i = 0; i < 20; i += 1) applySquad(world, 0.1, []);
  const guard = entity(world, 'ally');
  assert.ok(Math.hypot(guard.x - 8, guard.y - 5) < 4);
});

test('a move order overrides a patrol strategy', () => {
  const ally = actor('ally', GLYPH.ALLY_GUARD, 4, 6, FACTION.PLAYER, 4);
  ally.strategy = STRATEGY.PATROL;
  const world = arena([
    actor('hero', GLYPH.HERO, 4, 5, FACTION.PLAYER, 5),
    ally,
  ]);
  applySquad(world, 0.25, [{ type: COMMAND.ORDER, id: 'ally', x: 10, y: 6 }]);
  assert.ok(entity(world, 'ally').x > 4);
});

test('an ally faces its own movement rather than world aim', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 8, 5, FACTION.PLAYER, 5),
    actor('ally', GLYPH.ALLY_SCOUT, 4, 5, FACTION.PLAYER, 4),
  ]);
  world.aim = 1.7;
  entity(world, 'hero').facing = 1.7;
  applySquad(world, 0.25, []);
  const facing = entity(world, 'ally').facing;
  assert.ok(Math.abs(facing) < 0.4);
});

test('a relocated ally holds position after WASD stops', () => {
  const world = holdWorld();
  const before = { ...entity(world, 'ally') };
  applySquad(world, 0.2, []);
  const ally = entity(world, 'ally');
  assert.ok(Math.hypot(ally.x - before.x, ally.y - before.y) < 0.05);
});

test('a relocated ally holds position after a move order', () => {
  const ally = actor('ally', GLYPH.ALLY_GUARD, 4, 6, FACTION.PLAYER, 4);
  ally.strategy = STRATEGY.PATROL;
  const world = arena([
    actor('hero', GLYPH.HERO, 4, 5, FACTION.PLAYER, 5),
    ally,
  ]);
  applySquad(world, 0.25, [{ type: COMMAND.ORDER, id: 'ally', x: 10, y: 6 }]);
  for (let i = 0; i < 40; i += 1) applySquad(world, 0.1, []);
  const guard = entity(world, 'ally');
  assert.ok(Math.hypot(guard.x - 10, guard.y - 6) < 0.3);
});

test('a holding ally stays when placed beside the hero', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 8, 5, FACTION.PLAYER, 5),
    actor('ally', GLYPH.ALLY_SCOUT, 8 - REJOIN_DISTANCE * 0.4, 5, FACTION.PLAYER, 4),
  ]);
  world.selectedId = 'ally';
  applySquad(world, 0.1, [{ type: COMMAND.MOVE_HERO, dx: 1, dy: 0 }]);
  const planted = { ...entity(world, 'ally') };
  for (let i = 0; i < 12; i += 1) applySquad(world, 0.1, []);
  const ally = entity(world, 'ally');
  assert.ok(Math.hypot(ally.x - planted.x, ally.y - planted.y) < 0.05);
});

test('a holding ally rejoins when the hero passes nearby', () => {
  const world = holdWorld();
  const hero = entity(world, 'hero');
  const ally = entity(world, 'ally');
  hero.x = ally.x;
  hero.y = ally.y;
  const holdX = ally.x;
  const holdY = ally.y;
  for (let i = 0; i < 8; i += 1) applySquad(world, 0.1, []);
  const rejoined = entity(world, 'ally');
  assert.ok(Math.hypot(rejoined.x - holdX, rejoined.y - holdY) > 0.2);
});

test('a holding ally returns when the hero moves too far away', () => {
  const world = holdWorld();
  const hero = entity(world, 'hero');
  const ally = entity(world, 'ally');
  hero.x = ally.x + LEASH_DISTANCE + 1;
  hero.y = ally.y;
  const before = ally.x;
  applySquad(world, 0.25, []);
  assert.ok(entity(world, 'ally').x > before);
});

test('an attack order still sends a holding ally toward the enemy', () => {
  const world = holdWorld();
  world.entities.push(actor('foe', GLYPH.ENEMY_GRUNT, 16, 6, FACTION.ENEMY, 3));
  const before = entity(world, 'ally').x;
  applySquad(world, 0.25, [{
    type: COMMAND.ORDER,
    id: 'ally',
    x: 16,
    y: 6,
    targetId: 'foe',
  }]);
  assert.ok(entity(world, 'ally').x > before);
});

test('an ally does not walk through a brick', () => {
  const brick = item('brick', GLYPH.BRICK, 6, 5);
  const world = arena([
    actor('hero', GLYPH.HERO, 3, 5, FACTION.PLAYER, 5),
    actor('ally', GLYPH.ALLY_SCOUT, 4, 5, FACTION.PLAYER, 4),
    brick,
  ]);
  for (let i = 0; i < 40; i += 1) {
    applySquad(world, 0.1, [{ type: COMMAND.ORDER, id: 'ally', x: 8, y: 5 }]);
    const ally = entity(world, 'ally');
    assert.ok(Math.hypot(ally.x - brick.x, ally.y - brick.y) > 0.8);
  }
});

test('an ally paths around a brick to the ordered point', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 3, 5, FACTION.PLAYER, 5),
    actor('ally', GLYPH.ALLY_SCOUT, 4, 5, FACTION.PLAYER, 4),
    item('brick', GLYPH.BRICK, 6, 5),
  ]);
  for (let i = 0; i < 40; i += 1) {
    applySquad(world, 0.1, [{ type: COMMAND.ORDER, id: 'ally', x: 8, y: 5 }]);
  }
  const ally = entity(world, 'ally');
  assert.ok(Math.hypot(ally.x - 8, ally.y - 5) < 0.4);
});

test('an ally paths around a solid tree toward the hero', () => {
  const tree = {
    id: 'tree',
    glyphId: GLYPH.TREE_LARGE,
    x: 8,
    y: 5,
    size: 2.05,
  };
  const world = arena([
    actor('hero', GLYPH.HERO, 12, 5, FACTION.PLAYER, 5),
    actor('ally', GLYPH.ALLY_SCOUT, 4, 5, FACTION.PLAYER, 4),
  ]);
  world.terrain = [tree];
  for (let i = 0; i < 50; i += 1) {
    applySquad(world, 0.1, []);
    const ally = entity(world, 'ally');
    assert.ok(Math.hypot(ally.x - tree.x, ally.y - tree.y) > tree.size / 2 + 0.3);
  }
  const ally = entity(world, 'ally');
  assert.ok(ally.x > 9);
});

test('an attack order paths a holding ally around a tree', () => {
  const tree = {
    id: 'tree',
    glyphId: GLYPH.TREE_LARGE,
    x: 12,
    y: 6,
    size: 2.05,
  };
  const world = holdWorld();
  world.terrain = [tree];
  world.entities.push(actor('foe', GLYPH.ENEMY_GRUNT, 16, 6, FACTION.ENEMY, 3));
  for (let i = 0; i < 40; i += 1) {
    applySquad(world, 0.1, [{
      type: COMMAND.ORDER,
      id: 'ally',
      x: 16,
      y: 6,
      targetId: 'foe',
    }]);
    const ally = entity(world, 'ally');
    assert.ok(Math.hypot(ally.x - tree.x, ally.y - tree.y) > tree.size / 2 + 0.3);
  }
  assert.ok(entity(world, 'ally').x > 13);
});

function holdWorld() {
  const world = arena([
    actor('hero', GLYPH.HERO, 4, 5, FACTION.PLAYER, 5),
    actor('ally', GLYPH.ALLY_SCOUT, 10, 6, FACTION.PLAYER, 4),
  ]);
  world.selectedId = 'ally';
  applySquad(world, 0.1, [{ type: COMMAND.MOVE_HERO, dx: 1, dy: 0 }]);
  return world;
}

function followWorld(facing) {
  const world = arena([
    actor('hero', GLYPH.HERO, 8, 5, FACTION.PLAYER, 5),
    actor('ally', GLYPH.ALLY_SCOUT, 6.4, 5, FACTION.PLAYER, 4),
  ]);
  entity(world, 'hero').stride = Math.PI;
  entity(world, 'hero').facing = facing;
  world.aim = facing;
  return world;
}

function arena(entities) {
  return {
    width: 32,
    height: 18,
    terrain: [],
    entities,
    selectedId: 'hero',
    heroId: 'hero',
    kills: 0,
    quest: QUEST.TAKE_KEY,
    aim: 0,
    projectiles: [],
    strokes: [],
  };
}

function actor(id, glyphId, x, y, faction, hp) {
  return {
    id,
    glyphId,
    x,
    y,
    facing: 0,
    stride: Math.PI,
    faction,
    hp,
    status: STATUS.NONE,
    heldGlyphId: null,
    order: ORDER.FOLLOW,
    orderX: x,
    orderY: y,
    orderTargetId: null,
    strategy: STRATEGY.FOLLOW,
    slot: 0,
    phase: 0,
    homeX: x,
    homeY: y,
  };
}

function item(id, glyphId, x, y) {
  return actor(id, glyphId, x, y, FACTION.NEUTRAL, 1);
}

function entity(world, id) {
  return world.entities.find((entry) => entry.id === id);
}
