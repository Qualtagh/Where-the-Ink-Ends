import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND } from '../src/shared/commands.js';
import { FACTION, ORDER, QUEST, STATUS, STRATEGY } from '../src/shared/constants.js';
import { GLYPH } from '../src/shared/glyphs.js';
import { applySquad } from '../src/shared/squad.js';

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

test('an ally does not walk through a brick', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 3, 5, FACTION.PLAYER, 5),
    actor('ally', GLYPH.ALLY_SCOUT, 4, 5, FACTION.PLAYER, 4),
    item('brick', GLYPH.BRICK, 6, 5),
  ]);
  for (let i = 0; i < 20; i += 1) {
    applySquad(world, 0.1, [{ type: COMMAND.ORDER, id: 'ally', x: 8, y: 5 }]);
  }
  assert.ok(entity(world, 'ally').x < 6);
});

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
