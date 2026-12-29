import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND } from '../src/shared/commands.js';
import { tick } from '../src/shared/sim.js';
import { createWorld, entityById } from '../src/shared/world.js';

test('aim updates world aim and hero facing', () => {
  const world = createWorld();
  const next = tick(world, 1 / 60, [{ type: COMMAND.AIM, angle: 1.2 }]);
  const hero = entityById(next, next.heroId);
  assert.equal(next.aim, 1.2);
  assert.equal(hero.facing, 1.2);
});
