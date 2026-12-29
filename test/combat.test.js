import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND } from '../src/shared/commands.js';
import { FACTION, GROWTH_KILLS, ORDER, QUEST, STATUS } from '../src/shared/constants.js';
import { applyCombat } from '../src/shared/combat.js';
import { GLYPH } from '../src/shared/glyphs.js';

test('slash damages an adjacent enemy', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SLASH),
    actor('foe', GLYPH.ENEMY_GRUNT, 6, 5, FACTION.ENEMY, 3, null),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'foe').hp, 2);
});

test('walking over a weapon equips it', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SLASH),
    item('bombPickup', GLYPH.BOMB, 5.2, 5),
  ]);
  applyCombat(world, 1 / 60, []);
  assert.equal(entity(world, 'hero').heldGlyphId, GLYPH.BOMB);
});

test('a swapped weapon stays equipped on the next tick', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SLASH),
    item('bombPickup', GLYPH.BOMB, 5.2, 5),
  ]);
  applyCombat(world, 1 / 60, []);
  applyCombat(world, 1 / 60, []);
  assert.equal(entity(world, 'hero').heldGlyphId, GLYPH.BOMB);
});

test('a kill rewrites the foe into a corpse', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SLASH),
    actor('foe', GLYPH.ENEMY_GRUNT, 6, 5, FACTION.ENEMY, 1, GLYPH.SPEAR),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'foe').glyphId, GLYPH.CORPSE);
});

test('growth rewrites the hero after GROWTH_KILLS', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SLASH),
    actor('foe', GLYPH.ENEMY_GRUNT, 6, 5, FACTION.ENEMY, 1, null),
  ]);
  world.kills = GROWTH_KILLS - 1;
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'hero').glyphId, GLYPH.HERO_GROWN);
});

test('using water sets wet status', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.WATER),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'hero').status, STATUS.WET);
});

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

function actor(id, glyphId, x, y, faction, hp, heldGlyphId) {
  return {
    id,
    glyphId,
    x,
    y,
    facing: 0,
    faction,
    hp,
    status: STATUS.NONE,
    heldGlyphId,
    order: ORDER.FOLLOW,
    orderX: x,
    orderY: y,
    orderTargetId: null,
  };
}

function item(id, glyphId, x, y) {
  return actor(id, glyphId, x, y, FACTION.NEUTRAL, 1, null);
}

function entity(world, id) {
  return world.entities.find((entry) => entry.id === id);
}
