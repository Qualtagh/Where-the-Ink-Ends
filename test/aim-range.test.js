import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND } from '../src/shared/commands.js';
import { BEAM_LENGTH, FACTION, HERO_HP, ORDER, QUEST, STATUS } from '../src/shared/constants.js';
import { applyCombat } from '../src/shared/combat.js';
import { GLYPH } from '../src/shared/glyphs.js';

test('a beam ends at a nearby aim point', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.BEAM),
  ]);
  world.aimX = 9;
  world.aimY = 9;
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  const stroke = world.strokes.find((entry) => entry.glyphId === GLYPH.BEAM);
  assert.equal(stroke.length, 4);
  assert.ok(stroke.glyphs.every((glyph) => glyph.x <= 9 + 1e-9));
});

test('a beam keeps max range when the aim point is farther', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.BEAM),
  ]);
  world.aimX = 5 + BEAM_LENGTH + 4;
  world.aimY = 9;
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  const stroke = world.strokes.find((entry) => entry.glyphId === GLYPH.BEAM);
  assert.equal(stroke.length, BEAM_LENGTH);
});

test('a beam does not hit a foe beyond a nearby aim point', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.BEAM),
    actor('foe', GLYPH.ENEMY_GRUNT, 12, 9, FACTION.ENEMY, 3, null),
  ]);
  world.aimX = 8;
  world.aimY = 9;
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'foe').hp, 3);
});

test('a pulse does not reach a foe beyond a nearby aim point', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.PULSE),
    actor('foe', GLYPH.ENEMY_GRUNT, 12, 9, FACTION.ENEMY, 3, null),
  ]);
  world.aimX = 8;
  world.aimY = 9;
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  for (let i = 0; i < 30; i += 1) applyCombat(world, 1 / 60, []);
  assert.equal(entity(world, 'foe').hp, 3);
});

test('a water stream ends at a nearby aim point', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SPEAR),
  ]);
  world.aimX = 6.5;
  world.aimY = 5;
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  const stroke = world.strokes.find((entry) => entry.kind === 'water');
  assert.equal(stroke.length, 1.5);
});

test('a water stream does not wet a foe beyond a nearby aim point', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SPEAR),
    actor('foe', GLYPH.ENEMY_GRUNT, 8, 5, FACTION.ENEMY, 3, GLYPH.BEAM),
  ]);
  world.aimX = 6.2;
  world.aimY = 5;
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'foe').status, STATUS.NONE);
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

function entity(world, id) {
  return world.entities.find((entry) => entry.id === id);
}
