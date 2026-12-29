import assert from 'node:assert/strict';
import test from 'node:test';
import { FACTION, HERO_HP, ORDER, QUEST, STATUS } from '../src/shared/constants.js';
import { applyCombat } from '../src/shared/combat.js';
import { GLYPH } from '../src/shared/glyphs.js';
import { applySpawn, livingEnemies, SPAWN_EVERY } from '../src/shared/spawn.js';
import { createWorld, entityById } from '../src/shared/world.js';

test('a quiet field gains a new enemy after the spawn interval', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 4, 5, FACTION.PLAYER, HERO_HP),
  ]);
  applySpawn(world, SPAWN_EVERY);
  assert.equal(livingEnemies(world), 1);
});

test('spawning waits until the interval has passed', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 4, 5, FACTION.PLAYER, HERO_HP),
  ]);
  applySpawn(world, SPAWN_EVERY * 0.4);
  assert.equal(livingEnemies(world), 0);
});

test('starting allies have 4 HP', () => {
  const world = createWorld();
  const allies = world.entities.filter((entity) => (
    entity.faction === FACTION.PLAYER && entity.id !== world.heroId
  ));
  assert.ok(allies.length > 0);
  assert.ok(allies.every((ally) => ally.hp === 4));
});

test('the starting hero survives two spaced enemy slashes', () => {
  const world = createWorld();
  const hero = entityById(world, world.heroId);
  const foe = world.entities.find((entity) => entity.faction === FACTION.ENEMY);
  foe.x = hero.x + 0.8;
  foe.y = hero.y;
  foe.heldGlyphId = GLYPH.SLASH;
  applyCombat(world, 0.8, []);
  applyCombat(world, 0.8, []);
  assert.ok(entityById(world, world.heroId).hp > 0);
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
    spawnAge: 0,
    spawnSerial: 0,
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
    faction,
    hp,
    status: STATUS.NONE,
    heldGlyphId: glyphId === GLYPH.HERO ? GLYPH.SLASH : null,
    order: ORDER.FOLLOW,
    orderX: x,
    orderY: y,
    orderTargetId: null,
  };
}
