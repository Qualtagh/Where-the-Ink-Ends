import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND } from '../src/shared/commands.js';
import { OFFERS } from '../src/shared/exchange.js';
import { isSolid } from '../src/shared/grid.js';
import { batter } from '../src/shared/props.js';
import { readSave, writeSave } from '../src/shared/save.js';
import { createWorld } from '../src/shared/simulation.js';
import { addFoe, openMap, run, steer } from './field.js';

const HERO = { kind: 'hero', x: 5, y: 10 };

function builder(bag, map = {}) {
  const world = createWorld(openMap({ party: [HERO], ...map }));
  Object.assign(world.bag, bag);
  const build = (item, x, y) => run(world, 0.05, [{ type: COMMAND.BUILD, item, x, y }]);
  return { world, build };
}

test('a wall is built on the chosen tile and uses up one', () => {
  const { world, build } = builder({ wall: 2 });
  build('wall', 7.3, 10.8);
  assert.ok(isSolid(world.map.grid, 7.5, 10.5));
  assert.equal(world.bag.wall, 1);
});

test('nothing is built far away, on a taken tile or on top of someone', () => {
  const { world, build } = builder({ wall: 5 }, { props: [{ kind: 'rock', x: 7.5, y: 10.5 }], folk: [{ kind: 'cow', x: 5.5, y: 12.5 }] });
  for (const [x, y] of [[20, 10], [7.5, 10.5], [5.5, 12.5], [5, 10]]) build('wall', x, y);
  assert.equal(world.bag.wall, 5);
});

test('building on a damaged wall mends it', () => {
  const { world, build } = builder({ wall: 1 }, { props: [{ kind: 'wall', x: 7.5, y: 10.5, column: 7, row: 10 }] });
  const [wall] = world.props.values();
  batter(world, wall, 5);
  build('wall', 7.5, 10.5);
  assert.equal(wall.health, wall.maxHealth);
  assert.equal(world.props.size, 1);
});

test('a built turret shoots and keeps standing after reopening', () => {
  const { world, build } = builder({ turret: 1 });
  build('turret', 7.5, 10.5);
  const foe = addFoe(world, 'rhino', 14, 10, { speed: 0, charges: false });
  run(world, 2, [steer({})]);
  assert.ok(foe.health < foe.maxHealth);
  world.foes = [];
  const reopened = readSave(writeSave(world), openMap({ party: [HERO] }));
  assert.equal(reopened.turrets.length, 1);
});

test('an axe breaks a turret into wood', () => {
  const { world } = builder({ axe: 1 }, { props: [{ kind: 'turret', x: 7.5, y: 10.5 }] });
  run(world, 6, [{ type: COMMAND.EQUIP, slot: 0, item: 'axe' }, { type: COMMAND.FIGHT, targetId: world.turrets[0].id }]);
  run(world, 2);
  assert.equal(world.turrets.length, 0);
  assert.ok(world.bag.wood > 0);
});

test('things are made at a table and only from what is in the bag', () => {
  const { world } = builder({}, { props: [{ kind: 'table', x: 6.5, y: 10 }] });
  const [table] = world.props.values();
  const index = OFFERS.table.findIndex(({ item }) => item === 'wall');
  const make = () => run(world, 0.05, [{ type: COMMAND.EXCHANGE, sourceId: table.id, index }]);
  make();
  assert.equal(world.bag.wall, undefined);
  Object.assign(world.bag, OFFERS.table[index].asks);
  make();
  assert.deepEqual(world.bag, { wall: OFFERS.table[index].count });
});

test('a meal cooked at the campfire heals the whole party', () => {
  const world = createWorld(openMap({ party: [HERO, { kind: 'guard', x: 6, y: 11 }], fires: [{ x: 6.5, y: 9, light: 3 }] }));
  const index = OFFERS.campfire.findIndex(({ item }) => item === 'stew');
  Object.assign(world.bag, OFFERS.campfire[index].asks);
  for (const member of world.party) member.health = 5;
  run(world, 0.05, [{ type: COMMAND.EXCHANGE, sourceId: world.hearths[0].id, index }]);
  run(world, 0.05, [{ type: COMMAND.APPLY, item: 'stew' }]);
  assert.ok(world.party.every(({ health }) => health > 15));
  assert.deepEqual(world.bag, {});
});
