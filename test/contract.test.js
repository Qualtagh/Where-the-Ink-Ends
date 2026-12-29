import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND } from '../src/shared/commands.js';
import { GLYPH, glyphById } from '../src/shared/glyphs.js';
import { tick } from '../src/shared/sim.js';
import { createWorld, entityById } from '../src/shared/world.js';

test('catalog lookup by id returns the matching entry', () => {
  const fixtureId = GLYPH.SLASH;
  assert.equal(glyphById(fixtureId).id, fixtureId);
});

test('catalog lookup by id returns undefined for an unknown id', () => {
  assert.equal(glyphById('missing-glyph'), undefined);
});

test('createWorld produces a hero entity', () => {
  const world = createWorld();
  const hero = entityById(world, world.heroId);
  assert.equal(hero.id, world.heroId);
});

test('tick with moveHero changes hero position', () => {
  const world = createWorld();
  const before = entityById(world, world.heroId);
  const next = tick(world, 1, [{ type: COMMAND.MOVE_HERO, dx: 1, dy: 0 }]);
  const after = entityById(next, next.heroId);
  assert.notEqual(after.x, before.x);
});

test('tick does not mutate the input world', () => {
  const world = createWorld();
  const beforeX = entityById(world, world.heroId).x;
  tick(world, 1, [{ type: COMMAND.MOVE_HERO, dx: 1, dy: 0 }]);
  assert.equal(entityById(world, world.heroId).x, beforeX);
});
