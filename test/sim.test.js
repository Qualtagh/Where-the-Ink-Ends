import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND } from '../src/shared/commands.js';
import { FACTION } from '../src/shared/constants.js';
import { tick } from '../src/shared/sim.js';
import { createWorld, entityById } from '../src/shared/world.js';

test('aim updates world aim and hero facing', () => {
  const world = createWorld();
  const next = tick(world, 1 / 60, [{ type: COMMAND.AIM, angle: 1.2 }]);
  const hero = entityById(next, next.heroId);
  assert.equal(next.aim, 1.2);
  assert.equal(hero.facing, 1.2);
});

test('aim stores the pointer world point', () => {
  const world = createWorld();
  const next = tick(world, 1 / 60, [{ type: COMMAND.AIM, angle: 0.4, x: 11, y: 7 }]);
  assert.equal(next.aimX, 11);
  assert.equal(next.aimY, 7);
});

test('moveHero walks the selected ally and leaves the hero still', () => {
  const world = createWorld();
  const ally = world.entities.find((entity) => (
    entity.faction === FACTION.PLAYER && entity.id !== world.heroId
  ));
  world.selectedId = ally.id;
  const heroBefore = entityById(world, world.heroId);
  const heroX = heroBefore.x;
  const heroY = heroBefore.y;
  const allyX = ally.x;
  const next = tick(world, 0.1, [{ type: COMMAND.MOVE_HERO, dx: -1, dy: 0 }]);
  const heroAfter = entityById(next, next.heroId);
  const allyAfter = entityById(next, ally.id);
  assert.equal(heroAfter.x, heroX);
  assert.equal(heroAfter.y, heroY);
  assert.ok(allyAfter.x < allyX);
});
