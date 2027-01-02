import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND, EVENT } from '../src/shared/commands.js';
import { COTTAGE_DOORSTEP, createCottagePlace, isCottageWhole } from '../src/shared/cottage.js';
import { arrive } from '../src/shared/flight.js';
import { createFlow, spreadFlow, UNREACHED } from '../src/shared/flow.js';
import { ARRIVAL } from '../src/shared/gate.js';
import { cellAt } from '../src/shared/grid.js';
import { COTTAGE, outlineOf } from '../src/shared/houses.js';
import { createMap } from '../src/shared/map.js';
import { isInside } from '../src/shared/plan.js';
import { addProp, propNear, removeProp } from '../src/shared/props.js';
import { CAMP_SPOTS } from '../src/shared/refugee-camp.js';
import { writeSave } from '../src/shared/save.js';
import { createWorld } from '../src/shared/simulation.js';
import { distance, reopen, run } from './field.js';

const PLACE = createCottagePlace();
const INSIDE = Object.freeze({ x: 10.5, y: 177.4 });

function calmLand() {
  const world = createWorld(createMap());
  world.flight = { time: 0, due: 0, isOver: false };
  arrive(world, false);
  return world;
}

const partAt = (world, { column, row }) => propNear(world, column + 0.5, row + 0.5, 0.1, ({ kind }) => kind === 'wall' || kind === 'door');
const gapsIn = (world) => outlineOf(COTTAGE).filter((tile) => !partAt(world, tile));

function makeWhole(world) {
  const { hero, bag } = world.host;
  Object.assign(bag, { wall: 30, door: 1 });
  Object.assign(hero, { x: INSIDE.x, y: INSIDE.y });
  return gapsIn(world).flatMap(({ column, row }) => {
    const isDoorway = column === COTTAGE.doorX && row === COTTAGE.bottom;
    return run(world, 0.05, [{ type: COMMAND.BUILD, item: isDoorway ? 'door' : 'wall', x: column + 0.5, y: row + 0.5 }]);
  });
}

const fall = (world) => {
  world.host.hero.health = 0;
  run(world, 4);
};

test('the cottage can be reached from the camp on foot', () => {
  const { map: { grid } } = calmLand();
  const flow = createFlow(grid, {});
  spreadFlow(grid, flow, [ARRIVAL]);
  for (const { x, y } of [COTTAGE_DOORSTEP, INSIDE]) assert.notEqual(flow.costs[cellAt(grid, x, y)], UNREACHED);
});

test('walls in every gap and a door make the cottage whole, and the hero says so once', () => {
  const world = calmLand();
  assert.ok(!isCottageWhole(world));
  const events = makeWhole(world);
  assert.ok(isCottageWhole(world));
  assert.equal(events.filter(({ type, source }) => type === EVENT.SPOKE && source === world.host.hero).length, 1);
});

test('a cottage walled up without a door is no home', () => {
  const world = calmLand();
  for (const { column, row } of gapsIn(world)) addProp(world, { kind: 'wall', x: column + 0.5, y: row + 0.5, column, row });
  assert.ok(!isCottageWhole(world));
});

test('whoever falls wakes at the door of the cottage once it is whole', () => {
  const world = calmLand();
  makeWhole(world);
  fall(world);
  assert.ok(world.host.hero.health > 0 && distance(world.host.hero, COTTAGE_DOORSTEP) < 4);
});

test('a cottage with a new hole in its wall is no home until it is mended', () => {
  const world = calmLand();
  makeWhole(world);
  removeProp(world, partAt(world, { column: COTTAGE.left, row: COTTAGE.top }), null);
  fall(world);
  assert.ok(distance(world.host.hero, CAMP_SPOTS.infirmary) < 5);
});

test('a repaired cottage is still the home after reopening', () => {
  const world = calmLand();
  makeWhole(world);
  const reopened = reopen(world);
  assert.equal(reopened.props.size, world.props.size);
  assert.ok(isCottageWhole(reopened));
});

test('a world settled before there was a cottage gets one in place of the trees on its ground', () => {
  const before = calmLand();
  const old = JSON.parse(writeSave(before));
  const isOnGround = ({ x, y }) => isInside(PLACE.plan, x, y);
  const tree = { kind: 'pine', id: 9e6, x: INSIDE.x, y: INSIDE.y, size: 1, health: 12, solid: true, lit: true };
  old.places = old.places.filter((name) => name !== PLACE.name);
  old.props = [...old.props.filter((prop) => !isOnGround(prop)), tree];
  Object.assign(old.slots[0].party[0], { x: INSIDE.x + 1, y: INSIDE.y });
  const world = reopen(before, undefined, JSON.stringify(old));
  assert.ok(!world.props.has(tree.id));
  assert.equal([...world.props.values()].filter(isOnGround).length, [...before.props.values()].filter(isOnGround).length);
  assert.ok(distance(world.host.hero, CAMP_SPOTS.infirmary) < 1);
});
