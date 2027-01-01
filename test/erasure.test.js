import assert from 'node:assert/strict';
import test from 'node:test';
import { ORDER } from '../src/shared/commands.js';
import { FRONT } from '../src/shared/erasure.js';
import { isBlank, isSolid } from '../src/shared/grid.js';
import { createMap } from '../src/shared/map.js';
import { roadX } from '../src/shared/road.js';
import { readSave, writeSave } from '../src/shared/save.js';
import { createWorld } from '../src/shared/simulation.js';
import { reopen, run, steer } from './field.js';

const walkNorth = (world, seconds) => run(world, seconds, [steer({ moveY: -1 })]);

test('the blank follows the hero, takes what stood there and closes the way back', () => {
  const world = createWorld(createMap());
  const begin = { x: world.host.hero.x, y: world.host.hero.y };
  const things = world.props.size;
  walkNorth(world, 4);
  run(world, 3, [steer({})]);
  assert.ok(isBlank(world.map.grid, begin.x, begin.y));
  assert.ok(isSolid(world.map.grid, begin.x, begin.y));
  assert.ok(world.props.size < things);
});

test('the blank never reaches a hero who stands still', () => {
  const world = createWorld(createMap());
  run(world, 10);
  const { x, y } = world.host.hero;
  assert.ok(!isSolid(world.map.grid, x, y));
  assert.equal(world.host.hero.health, world.host.hero.maxHealth);
});

test('the hero can walk the whole road to the crossing, and the blank stops at the shore', () => {
  const world = createWorld(createMap());
  world.foes = [];
  world.host.hero.order = { type: ORDER.GO, x: roadX(32), y: 32, stalled: 0, fromX: 0, fromY: 0 };
  run(world, 30);
  assert.ok(world.host.hero.y < 33, `stopped at ${world.host.hero.y.toFixed(1)}`);
  assert.equal(world.front, FRONT.end);
  assert.ok(!isBlank(world.map.grid, roadX(57), 57));
});

test('whoever falls before finding the camp wakes on the road, and afterwards at the camp', () => {
  const world = createWorld(createMap());
  const fallAndWake = (x, y) => {
    Object.assign(world.host.hero, { x, y });
    run(world, 0.1);
    world.host.hero.health = 0;
    run(world, 4);
    return world.host.hero;
  };
  world.front = FRONT.end;
  const early = fallAndWake(50, 50);
  assert.ok(early.y > 52 && early.y < FRONT.end && !isSolid(world.map.grid, early.x, early.y));
  const { camp } = world.map;
  const late = fallAndWake(camp.x, camp.y);
  assert.ok(Math.hypot(late.x - camp.x, late.y - camp.y) < 5);
});

test('what was erased is still gone after reopening', () => {
  const world = createWorld(createMap());
  const { x, y } = world.host.hero;
  walkNorth(world, 4);
  run(world, 3, [steer({})]);
  const reopened = reopen(world);
  assert.ok(isSolid(reopened.map.grid, x, y));
  assert.deepEqual([...reopened.map.grid.blank], [...world.map.grid.blank]);
  assert.ok(!isBlank(reopened.map.grid, reopened.host.hero.x, reopened.host.hero.y));
});

test('a world from before the road opens with the road already erased', () => {
  const world = createWorld(createMap());
  const old = JSON.parse(writeSave(world));
  delete old.front;
  Object.assign(old.slots[0].party[0], { x: 27, y: 33 });
  const reopened = reopen(world, undefined, JSON.stringify(old));
  assert.ok(isBlank(reopened.map.grid, roadX(80), 80));
});
