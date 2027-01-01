import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND, ORDER } from '../src/shared/commands.js';
import { createWorld } from '../src/shared/simulation.js';
import { addFoe, aloneWith, distance, openMap, reopen, run, steer } from './field.js';

function heroIn(map) {
  const world = createWorld(openMap(map));
  aloneWith(world, 'hero');
  Object.assign(world.host.hero, { x: 5, y: 10 });
  return world;
}

const walkTo = (x, y) => ({ type: COMMAND.WALK, x, y });
const still = { speed: 0, awake: true };

test('the hero walks around a wall to the chosen place and stops there', () => {
  const world = heroIn({ walls: [[9, 4, 10, 16]] });
  run(world, 6, [walkTo(14, 10)]);
  assert.ok(distance(world.host.hero, { x: 14, y: 10 }) < 1);
  assert.equal(world.host.hero.order.type, ORDER.FOLLOW);
});

test('the hero gives up on a place that cannot be reached', () => {
  const world = heroIn({ walls: [[9, 0, 10, 20]] });
  run(world, 6, [walkTo(14, 10)]);
  assert.equal(world.host.hero.order.type, ORDER.FOLLOW);
  assert.ok(world.host.hero.x < 9);
});

test('one order is enough for the hero to come within reach of a foe and fell it', () => {
  const world = heroIn();
  world.host.bag.sword = 1;
  const foe = addFoe(world, 'rat', 12, 10, still);
  run(world, 6, [{ type: COMMAND.EQUIP, slot: 0, item: 'sword' }, { type: COMMAND.FIGHT, targetId: foe.id }]);
  assert.ok(!world.foes.includes(foe));
  assert.equal(world.host.hero.order.type, ORDER.FOLLOW);
});

test('attacking in place ends a walk', () => {
  const world = heroIn();
  run(world, 0.3, [walkTo(20, 10)]);
  run(world, 0.5, [steer({ attack: true })]);
  const { x } = world.host.hero;
  run(world, 1, [steer({})]);
  assert.ok(world.host.hero.x - x < 0.2);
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
  const reopened = reopen(world, openMap(map));
  run(reopened, 4);
  assert.ok(distance(reopened.host.hero, { x: 15, y: 10 }) < 1);
});

test('a hero with auto-attack fells foes within reach and keeps walking', () => {
  const world = heroIn();
  const foe = addFoe(world, 'rat', 10, 13, still);
  run(world, 5, [steer({ autoAttack: true }), walkTo(16, 10)]);
  assert.ok(!world.foes.includes(foe));
  assert.ok(distance(world.host.hero, { x: 16, y: 10 }) < 1);
});

test('a hero without auto-attack leaves foes alone', () => {
  const world = heroIn();
  const foe = addFoe(world, 'rat', 10, 10, still);
  run(world, 2, [steer({})]);
  assert.equal(foe.health, foe.maxHealth);
});

test('auto-attack does not give the party away to a sentry that suspects nothing', () => {
  const world = createWorld(openMap({ sentries: [{ kind: 'hollow', route: [[11, 10]], facing: 0 }] }));
  aloneWith(world, 'hero');
  const [sentry] = world.foes;
  run(world, 1, [{ type: COMMAND.TOGGLE_SNEAK }, steer({ autoAttack: true })]);
  assert.equal(sentry.awake, false);
  assert.equal(sentry.health, sentry.maxHealth);
});

test('the hero breaks the chosen thing when the weapon can', () => {
  const world = heroIn({ props: [{ kind: 'pine', x: 12, y: 10 }] });
  const [pine] = world.props.values();
  world.host.bag.axe = 1;
  run(world, 0.5, [{ type: COMMAND.FIGHT, targetId: pine.id }]);
  assert.equal(world.host.hero.order.type, ORDER.FOLLOW);
  run(world, 5, [{ type: COMMAND.EQUIP, slot: 0, item: 'axe' }, { type: COMMAND.FIGHT, targetId: pine.id }]);
  assert.ok([...world.props.values()].every(({ kind }) => kind !== 'pine'));
});

test('switching members leaves a waiting party where it is', () => {
  const world = createWorld(openMap());
  const [hero, guard, scribe] = aloneWith(world, 'hero', 'guard', 'scribe');
  const start = { x: hero.x, y: hero.y };
  Object.assign(guard, { x: 14, y: 10 });
  Object.assign(scribe, { x: 15, y: 10 });
  run(world, 1, [{ type: COMMAND.WAIT, slots: [1, 2] }]);
  run(world, 3, [{ type: COMMAND.PLAY, slot: 1 }]);
  assert.ok(distance(hero, start) < 1);
  assert.deepEqual([hero, scribe].map(({ order }) => order.type), [ORDER.STAY, ORDER.STAY]);
});

test('a running hero gets farther, unless the party sneaks', () => {
  const wayIn = (running, commands = []) => {
    const world = heroIn();
    run(world, 2, [...commands, steer({ moveX: 1, running })]);
    return world.host.hero.x - 5;
  };
  const sneak = [{ type: COMMAND.TOGGLE_SNEAK }];
  assert.ok(wayIn(true) > wayIn(false) * 1.3);
  assert.equal(wayIn(true, sneak), wayIn(false, sneak));
});

test('companions keep up with a running hero', () => {
  const world = createWorld(openMap({ width: 90, strangers: [] }));
  aloneWith(world, 'hero', 'guard');
  run(world, 8, [steer({ moveX: 1, running: true })]);
  assert.ok(distance(world.host.hero, world.party[1]) < 8, String(distance(world.host.hero, world.party[1])));
});
