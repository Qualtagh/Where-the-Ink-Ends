import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND } from '../src/shared/commands.js';
import { isOffered, OFFERS } from '../src/shared/exchange.js';
import { isSolid } from '../src/shared/grid.js';
import { batter } from '../src/shared/props.js';
import { createWorld } from '../src/shared/simulation.js';
import { addFoe, openMap, reopen, run, steer } from './field.js';

const HERO = { kind: 'hero', x: 5, y: 10 };

function builder(bag, map = {}) {
  const world = createWorld(openMap({ party: [HERO], ...map }));
  Object.assign(world.host.bag, bag);
  const build = (item, x, y) => run(world, 0.05, [{ type: COMMAND.BUILD, item, x, y }]);
  return { world, build };
}

test('a wall is built on the chosen tile and uses up one', () => {
  const { world, build } = builder({ wall: 2 });
  build('wall', 7.3, 10.8);
  assert.ok(isSolid(world.map.grid, 7.5, 10.5));
  assert.equal(world.host.bag.wall, 1);
});

test('nothing is built far away, on a taken tile or on top of someone', () => {
  const { world, build } = builder({ wall: 5 }, { props: [{ kind: 'rock', x: 7.5, y: 10.5 }], folk: [{ kind: 'cow', x: 5.5, y: 12.5 }] });
  for (const [x, y] of [[20, 10], [7.5, 10.5], [5.5, 12.5], [5, 10]]) build('wall', x, y);
  assert.equal(world.host.bag.wall, 5);
});

test('a bed needs more room than its tile', () => {
  const { world, build } = builder({ bed: 1 }, { props: [{ kind: 'wall', x: 7.5, y: 10.5, column: 7, row: 10 }] });
  build('bed', 6.5, 10.5);
  assert.equal(world.host.bag.bed, 1);
});

test('a built bed can be slept in', () => {
  const { world, build } = builder({ bed: 1 });
  build('bed', 7.5, 10.5);
  const [bed] = world.props.values();
  world.host.hero.wounds = 5;
  run(world, 2, [{ type: COMMAND.USE, targetId: bed.id }]);
  assert.equal(world.host.hero.wounds, 0);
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
  const reopened = reopen(world, openMap({ party: [HERO] }));
  assert.equal(reopened.turrets.length, 1);
});

test('an axe breaks a turret into wood', () => {
  const { world } = builder({ axe: 1 }, { props: [{ kind: 'turret', x: 7.5, y: 10.5 }] });
  run(world, 6, [{ type: COMMAND.EQUIP, slot: 0, item: 'axe' }, { type: COMMAND.FIGHT, targetId: world.turrets[0].id }]);
  run(world, 2);
  assert.equal(world.turrets.length, 0);
  assert.ok(world.host.bag.wood > 0);
});

test('things are made at a table and only from what is in the bag', () => {
  const { world } = builder({}, { props: [{ kind: 'table', x: 6.5, y: 10 }] });
  const [table] = world.props.values();
  const index = OFFERS.table.findIndex(({ item }) => item === 'wall');
  const make = () => run(world, 0.05, [{ type: COMMAND.EXCHANGE, sourceId: table.id, index }]);
  make();
  assert.equal(world.host.bag.wall, undefined);
  Object.assign(world.host.bag, OFFERS.table[index].asks);
  make();
  assert.deepEqual(world.host.bag, { wall: OFFERS.table[index].count });
});

test('what the calm land offers can be made there though no nest was closed', () => {
  const { world } = builder({});
  const offers = OFFERS.table.filter(({ afterFlight }) => afterFlight);
  assert.ok(offers.every((offer) => !isOffered(world, world.host, offer)));
  world.flight = { isOver: true };
  assert.ok(offers.every((offer) => isOffered(world, world.host, offer)));
});

test('a meal cooked at the campfire heals the whole party', () => {
  const world = createWorld(openMap({ party: [HERO, { kind: 'guard', x: 6, y: 11 }], fires: [{ x: 6.5, y: 9, light: 3 }] }));
  const index = OFFERS.campfire.findIndex(({ item }) => item === 'stew');
  Object.assign(world.host.bag, OFFERS.campfire[index].asks);
  for (const member of world.party) member.health = 5;
  run(world, 0.05, [{ type: COMMAND.EXCHANGE, sourceId: world.hearths[0].id, index }]);
  run(world, 0.05, [{ type: COMMAND.APPLY, item: 'stew' }]);
  assert.ok(world.party.every(({ health }) => health > 15));
  assert.deepEqual(world.host.bag, {});
});
