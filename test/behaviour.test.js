import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND, ORDER } from '../src/shared/commands.js';
import { createWorld } from '../src/shared/simulation.js';
import { addFoe, aloneWith, distance, openMap, run, steer } from './field.js';

test('companions do not run off to a foe far from the hero', () => {
  const world = createWorld(openMap());
  const [hero, guard] = aloneWith(world, 'hero', 'guard');
  addFoe(world, 'rhino', 14, 10, { speed: 0, charges: false });
  run(world, 3);
  assert.ok(distance(guard, hero) < 4);
});

test('companions break off a fight when the hero leaves', () => {
  const world = createWorld(openMap({ width: 80 }));
  const [hero, guard] = aloneWith(world, 'hero', 'guard');
  addFoe(world, 'rhino', 8, 10, { speed: 0, charges: false, health: 1e6, damage: 0 });
  run(world, 2);
  run(world, 6, [steer({ moveX: 1 })]);
  assert.ok(distance(guard, hero) < 8);
});

test('a badly hurt companion hides behind the hero', () => {
  const world = createWorld(openMap());
  const [hero, guard] = aloneWith(world, 'hero', 'guard');
  Object.assign(hero, { x: 10, y: 10, health: 1e6 });
  Object.assign(guard, { x: 12, y: 10, health: 5 });
  const foe = addFoe(world, 'hollow', 14.5, 10, { speed: 0, damage: 0 });
  run(world, 2);
  assert.ok(distance(guard, foe) > distance(hero, foe));
});

test('the cat leaves big foes alone', () => {
  const world = createWorld(openMap());
  aloneWith(world, 'hero', 'cat');
  const rhino = addFoe(world, 'rhino', 9, 10, { speed: 0, damage: 0 });
  run(world, 3);
  assert.equal(rhino.health, rhino.maxHealth);
});

test('a lone rat keeps its distance and a pack does not', () => {
  const nearestAfter = (count) => {
    const world = createWorld(openMap());
    const [hero] = aloneWith(world, 'hero');
    Object.assign(hero, { x: 8, y: 10, health: 1e6 });
    for (let i = 0; i < count; i += 1) addFoe(world, 'rat', 18, 9 + i * 0.4, { damage: 0 });
    run(world, 4);
    return Math.min(...world.foes.map((foe) => distance(foe, hero)));
  };
  assert.ok(nearestAfter(1) > 4);
  assert.ok(nearestAfter(6) < 2);
});

test('a rhino charges faster than it walks', () => {
  const world = createWorld(openMap());
  const [hero] = aloneWith(world, 'hero');
  Object.assign(hero, { x: 8, y: 10 });
  const rhino = addFoe(world, 'rhino', 14, 10);
  run(world, 1.3);
  assert.ok(14 - rhino.x > rhino.speed * 1.3);
  assert.ok(hero.health < hero.maxHealth);
});

test('foes do not follow the party into the firelight', () => {
  const world = createWorld(openMap({ fires: [{ x: 5, y: 10, light: 6 }] }));
  aloneWith(world, 'hero');
  const foe = addFoe(world, 'hollow', 14, 10, { nest: { x: 30, y: 10, left: 0 } });
  run(world, 5);
  assert.ok(foe.x > 11);
});

test('F calls a companion back from a distant post', () => {
  const world = createWorld(openMap());
  const [, guard] = aloneWith(world, 'hero', 'guard');
  run(world, 3, [{ type: COMMAND.GO, x: 25, y: 10 }]);
  assert.equal(guard.order.type, ORDER.HOLD);
  run(world, 6, [{ type: COMMAND.FOLLOW, slots: [1] }]);
  assert.ok(distance(guard, world.hero) < 4);
});
