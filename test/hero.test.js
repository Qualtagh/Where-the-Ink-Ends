import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND, ORDER } from '../src/shared/commands.js';
import { readSave, writeSave } from '../src/shared/save.js';
import { createWorld } from '../src/shared/simulation.js';
import { addFoe, aloneWith, distance, openMap, run, steer } from './field.js';

function heroIn(map) {
  const world = createWorld(openMap(map));
  aloneWith(world, 'hero');
  Object.assign(world.hero, { x: 5, y: 10 });
  return world;
}

const walkTo = (x, y) => ({ type: COMMAND.WALK, x, y });
const still = { speed: 0, awake: true };

test('the hero walks around a wall to the chosen place and stops there', () => {
  const world = heroIn({ walls: [[9, 4, 10, 16]] });
  run(world, 6, [walkTo(14, 10)]);
  assert.ok(distance(world.hero, { x: 14, y: 10 }) < 1);
  assert.equal(world.hero.order.type, ORDER.FOLLOW);
});

test('the hero gives up on a place that cannot be reached', () => {
  const world = heroIn({ walls: [[9, 0, 10, 20]] });
  run(world, 6, [walkTo(14, 10)]);
  assert.equal(world.hero.order.type, ORDER.FOLLOW);
  assert.ok(world.hero.x < 9);
});

test('one order is enough for the hero to come within reach of a foe and fell it', () => {
  const world = heroIn();
  world.bag.sword = 1;
  const foe = addFoe(world, 'rat', 12, 10, still);
  run(world, 6, [{ type: COMMAND.EQUIP, slot: 0, item: 'sword' }, { type: COMMAND.FIGHT, targetId: foe.id }]);
  assert.ok(!world.foes.includes(foe));
  assert.equal(world.hero.order.type, ORDER.FOLLOW);
});

test('attacking in place ends a walk', () => {
  const world = heroIn();
  run(world, 0.3, [walkTo(20, 10)]);
  run(world, 0.5, [steer({ attack: true })]);
  const { x } = world.hero;
  run(world, 1, [steer({})]);
  assert.ok(world.hero.x - x < 0.2);
});

test('halting ends a walk', () => {
  const world = heroIn();
  run(world, 0.3, [walkTo(20, 10)]);
  run(world, 2, [{ type: COMMAND.HALT }]);
  assert.ok(world.hero.x < 9);
});

test('a hero who hands over control does not finish the walk', () => {
  const world = createWorld(openMap());
  const [hero] = aloneWith(world, 'hero', 'guard');
  run(world, 0.2, [walkTo(30, 10)]);
  run(world, 5, [{ type: COMMAND.PLAY, slot: 1 }]);
  assert.ok(hero.x < 12);
});

test('a walk goes on after the world is saved and reopened', () => {
  const map = { width: 40 };
  const world = heroIn(map);
  run(world, 0.3, [walkTo(15, 10)]);
  const reopened = readSave(writeSave(world), openMap(map));
  run(reopened, 4);
  assert.ok(distance(reopened.hero, { x: 15, y: 10 }) < 1);
});
