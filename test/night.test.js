import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND, EVENT } from '../src/shared/commands.js';
import { SKY } from '../src/shared/night.js';
import { createWorld } from '../src/shared/simulation.js';
import { addFoe, distance, openMap, run, steer } from './field.js';

const WEST = Math.PI;
const NIGHT = { type: COMMAND.TOGGLE_NIGHT };
const HERO = { kind: 'hero', x: 8, y: 10 };
const LANTERN = { gear: { offhand: 'lantern' } };

function alone(member = {}, map = {}) {
  const world = createWorld({ ...openMap({ width: 80, height: 60, party: [{ ...HERO, ...member }], ...map }), isWild: true });
  world.campFound = true;
  return world;
}

function isNoticed(member, { commands = [NIGHT], props = [] } = {}) {
  const world = alone(member, { sentries: [{ kind: 'hollow', route: [[14, 10]], facing: WEST }], props });
  return run(world, 3, commands).some(({ type }) => type === EVENT.ALARM);
}

test('by night a sentry overlooks one who stands in the dark some way off', () => {
  assert.equal(isNoticed({}, { commands: [] }), true);
  assert.equal(isNoticed({}), false);
});

test('a carried lantern or a lamp nearby gives one away at night', () => {
  assert.equal(isNoticed(LANTERN), true);
  assert.equal(isNoticed({}, { props: [{ kind: 'lantern', x: 7, y: 11 }] }), true);
});

test('a fern does not hide the light of a lantern', () => {
  const sneaking = { commands: [NIGHT, { type: COMMAND.TOGGLE_SNEAK }], props: [{ kind: 'fern', x: 8, y: 10 }] };
  assert.equal(isNoticed({}, sneaking), false);
  assert.equal(isNoticed(LANTERN, sneaking), true);
});

test('night comes and goes by itself', () => {
  const world = alone();
  world.skyLeft = 1;
  run(world, 1.1);
  assert.equal(world.night, true);
  assert.equal(Math.round(world.skyLeft), SKY.night);
});

test('panthers come to those without a light and bats to those with one', () => {
  const visitorsOf = (member) => {
    const world = alone({ x: 40, y: 30, ...member });
    run(world, 16, [NIGHT]);
    return new Set(world.foes.map(({ kind }) => kind));
  };
  assert.deepEqual(visitorsOf({}), new Set(['panther']));
  assert.deepEqual(visitorsOf(LANTERN), new Set(['bat']));
});

test('nothing hunts by night until the camp is found', () => {
  const world = alone({ x: 40, y: 30 });
  world.campFound = false;
  run(world, 20, [NIGHT]);
  assert.equal(world.foes.length, 0);
});

test('nothing hunts near the first camp', () => {
  const world = alone({ x: 40, y: 30 }, { fires: [{ x: 30, y: 30, light: 5 }] });
  run(world, 20, [NIGHT]);
  assert.equal(world.foes.length, 0);
});

test('a panther keeps out of the light but bites in the dark', () => {
  const lossWith = (member) => {
    const world = alone({ x: 40, y: 30, ...member });
    world.night = true;
    addFoe(world, 'panther', 48, 30, { nest: undefined });
    run(world, 8, [steer({ aimX: 0 })]);
    return { lost: world.hero.maxHealth - world.hero.health, gap: distance(world.foes[0], world.hero) };
  };
  assert.ok(lossWith({}).lost > 0);
  const { lost, gap } = lossWith(LANTERN);
  assert.equal(lost, 0);
  assert.ok(gap > 4.5 && gap < 12);
});

test('beasts of the night leave when it is over', () => {
  const world = alone({ x: 40, y: 30 });
  addFoe(world, 'panther', 45, 30, { nest: undefined });
  run(world, 8);
  assert.equal(world.foes.length, 0);
});

test('a lantern can be taken up', () => {
  const world = alone({}, { props: [{ kind: 'lantern', x: 9, y: 10 }] });
  const [{ id }] = world.props.values();
  run(world, 1, [{ type: COMMAND.USE, targetId: id }]);
  assert.equal(world.bag.lantern, 1);
  assert.equal(world.props.size, 0);
});
