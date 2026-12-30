import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND, EVENT, ORDER } from '../src/shared/commands.js';
import { createMap } from '../src/shared/map.js';
import { isInside } from '../src/shared/plan.js';
import { CAVE } from '../src/shared/cave.js';
import { OUTPOST } from '../src/shared/outpost.js';
import { STOREHOUSE } from '../src/shared/storehouse.js';
import { TIDE } from '../src/shared/tide.js';
import { createWorld, SLOW_SECONDS, step } from '../src/shared/simulation.js';
import { addFoe, aloneWith, distance, FRAME, openMap, run, steer, wholeParty } from './field.js';

test('the hero does not walk through a wall', () => {
  const world = createWorld(openMap({ walls: [[8, 0, 9, 20]] }));
  run(world, 4, [steer({ moveX: 1 })]);
  assert.ok(world.hero.x < 8);
});

test('the hero slides around a stump however he meets it', () => {
  for (let y = 9; y <= 11; y += 0.1) {
    const world = createWorld(openMap({ walls: [[8, 9.5, 8.5, 10.5]] }));
    aloneWith(world, 'hero');
    Object.assign(world.hero, { x: 6, y });
    run(world, 3, [steer({ moveX: 1 })]);
    assert.ok(world.hero.x > 12, `jammed at height ${y.toFixed(1)}`);
  }
});

test('companions keep up with the hero', () => {
  const world = createWorld(openMap());
  run(world, 5, [steer({ moveX: 1 })]);
  assert.ok(world.party.every((member) => distance(member, world.hero) < 8));
});

test('a companion goes around a wall to its post', () => {
  const world = createWorld(openMap({ walls: [[15, 0, 16, 16]] }));
  const [, guard] = aloneWith(world, 'hero', 'guard');
  guard.order = { type: ORDER.STAY, x: 22, y: 5 };
  run(world, 9);
  assert.ok(distance(guard, { x: 22, y: 5 }) < 1);
});

test('a called companion returns to the hero', () => {
  const world = createWorld(openMap());
  const [, guard] = aloneWith(world, 'hero', 'guard');
  Object.assign(guard, { x: 22, y: 10 });
  run(world, 1, [{ type: COMMAND.WAIT, slots: [1] }]);
  assert.ok(distance(guard, { x: 22, y: 10 }) < 1);
  run(world, 5, [{ type: COMMAND.FOLLOW, slots: [1] }]);
  assert.ok(distance(guard, world.hero) < 4);
});

test('an arrow stops at a wall', () => {
  const world = createWorld(openMap({ walls: [[10, 8, 11, 12]] }));
  aloneWith(world, 'hero');
  Object.assign(world.hero, { x: 6, y: 10 });
  const foe = addFoe(world, 'rhino', 14, 10, { speed: 0 });
  run(world, 1, [steer({ attack: true })]);
  assert.equal(foe.health, foe.maxHealth);
});

test('a fireball hurts every foe around its goal', () => {
  const world = createWorld(openMap());
  world.hero.x = 5;
  aloneWith(world, 'scribe');
  const near = addFoe(world, 'rhino', 12, 10, { speed: 0 });
  const beside = addFoe(world, 'rhino', 13, 10, { speed: 0 });
  const away = addFoe(world, 'rhino', 18, 10, { speed: 0 });
  run(world, 1.2);
  assert.ok(near.health < near.maxHealth);
  assert.ok(beside.health < beside.maxHealth);
  assert.equal(away.health, away.maxHealth);
});

test('a companion revives a fallen friend', () => {
  const world = createWorld(openMap());
  const [hero] = aloneWith(world, 'hero', 'guard');
  hero.health = 0;
  run(world, 6);
  assert.ok(hero.health > 0);
});

test('a fully beaten party wakes at the camp and its nests go quiet', () => {
  const world = createWorld(openMap({ nests: [{ x: 30, y: 10, health: 60, brood: 5, pace: 0.1 }] }));
  world.nests[0].awake = true;
  for (const member of world.party) Object.assign(member, { x: 24, y: 10, health: 0 });
  addFoe(world, 'rat', 26, 10);
  run(world, 3.5);
  assert.ok(world.party.every((member) => member.health === member.maxHealth && distance(member, world.map.camp) < 5));
  assert.equal(world.foes.length, 0);
  assert.equal(world.nests[0].awake, false);
});

test('companions leave a sleeping nest alone', () => {
  const world = createWorld(openMap({ width: 60, nests: [{ x: 18, y: 10, health: 60, brood: 1, pace: 1 }] }));
  aloneWith(world, 'hero', 'guard');
  const [nest] = world.nests;
  Object.assign(world.party[0], { x: 7, y: 10 });
  Object.assign(world.party[1], { x: 7.5, y: 10 });
  run(world, 2);
  assert.equal(nest.health, nest.maxHealth);
});

test('a nest wakes when the party comes near and hatches no more than its brood', () => {
  const world = createWorld(openMap({ width: 60, nests: [{ x: 45, y: 10, health: 60, brood: 6, pace: 0.05 }] }));
  run(world, 1);
  assert.equal(world.foes.length, 0);
  for (const member of world.party) Object.assign(member, { x: 38, health: 1e6, maxHealth: 1e6, damage: 0 });
  const events = run(world, 2);
  assert.equal(world.foes.length, 6);
  assert.equal(events.filter(({ type }) => type === EVENT.NEST_WOKE).length, 1);
});

test('a foe that loses sight of the party wanders home', () => {
  const world = createWorld(openMap({ width: 100, nests: [] }));
  const nest = { x: 90, y: 10, health: 1, left: 0 };
  const foe = addFoe(world, 'rat', 30, 10, { nest, interest: 1 });
  run(world, 6);
  assert.ok(foe.x > 35);
});

test('a crowd standing on one spot spreads out without being flung away', () => {
  const world = createWorld(openMap());
  aloneWith(world, 'cat');
  Object.assign(world.party[0], { damage: 0, health: 1e6, maxHealth: 1e6 });
  for (let i = 0; i < 80; i += 1) addFoe(world, 'rat', 20, 10, { damage: 0 });
  run(world, 3);
  const spots = new Set(world.foes.map(({ x, y }) => `${x.toFixed(1)}:${y.toFixed(1)}`));
  assert.ok(spots.size > 60);
  assert.ok(world.foes.every((foe) => distance(foe, world.party[0]) < 12));
});

test('slow motion slows the world and the player can end it', () => {
  const world = createWorld(openMap());
  const start = world.hero.x;
  run(world, 1, [{ type: COMMAND.TOGGLE_SLOW }, steer({ moveX: 1 })]);
  assert.ok(world.hero.x - start < world.hero.speed * 0.3);
  step(world, FRAME, [{ type: COMMAND.TOGGLE_SLOW }]);
  assert.equal(world.slowLeft, 0);
});

test('slow motion ends by itself', () => {
  const world = createWorld(openMap());
  run(world, SLOW_SECONDS + 0.1, [{ type: COMMAND.TOGGLE_SLOW }]);
  assert.equal(world.slowLeft, 0);
});

function worldAtCamp() {
  const map = createMap();
  return createWorld({ ...map, party: wholeParty(map.camp) });
}

test('the party can walk from the camp to every nest', () => {
  const world = worldAtCamp();
  for (const nest of world.nests) Object.assign(nest, { closed: true, health: 0 });
  world.tide = TIDE.east;
  step(world, FRAME);
  for (const nest of world.nests) {
    const [, guard] = world.party;
    Object.assign(guard, { x: world.hero.x, y: world.hero.y, health: 1e6, maxHealth: 1e6, damage: 0 });
    guard.speed = 20;
    guard.order = { type: ORDER.STAY, x: nest.x, y: nest.y, heroWasAway: false };
    run(world, 12);
    assert.ok(distance(guard, nest) < 4, `stopped at ${guard.x.toFixed(1)}, ${guard.y.toFixed(1)}`);
  }
});

function heroOnRealMap() {
  const world = worldAtCamp();
  const [hero] = aloneWith(world, 'hero');
  Object.assign(hero, { speed: 20, health: 1e6, maxHealth: 1e6 });
  const useThing = (thing, seconds) => run(world, seconds, [{ type: COMMAND.USE, targetId: thing.id }]);
  const thingsIn = (plan, kind) => [...world.props.values()].filter((prop) => prop.kind === kind && isInside(plan, prop.x, prop.y));
  return { world, useThing, thingsIn };
}

test('the chest of the outpost can be reached from the camp', () => {
  const { world, useThing, thingsIn } = heroOnRealMap();
  const [chest] = thingsIn(OUTPOST, 'chest');
  useThing(chest, 20);
  assert.equal(chest.opened, true, `stopped at ${world.hero.x.toFixed(1)}, ${world.hero.y.toFixed(1)}`);
});

test('lighting the candles as the outpost shows them opens the way to the secret chest', () => {
  const { world, useThing, thingsIn } = heroOnRealMap();
  const { hero } = world;
  const secretChest = thingsIn(CAVE, 'chest').find(({ holds }) => holds.amulet);
  const candles = thingsIn(CAVE, 'candle').sort((a, b) => a.x - b.x);
  const [door] = thingsIn(CAVE, 'secretDoor');
  const hint = thingsIn(OUTPOST, 'sign')[0].words;
  Object.assign(hero, { x: 69.5, y: 20 });
  run(world, 0.5, [steer({ moveY: -1 })]);
  run(world, 0.1, [steer({})]);
  candles.forEach((candle, i) => { if (hint[i] === 'candle') useThing(candle, 2); });
  Object.assign(hero, { x: door.x, y: door.y + 1.5 });
  run(world, 0.5, [steer({ moveY: -1 })]);
  run(world, 0.1, [steer({})]);
  useThing(secretChest, 3);
  assert.equal(world.bag.amulet, 1);
});

test('the prisoner of the outpost can be freed from the camp', () => {
  const { world, useThing, thingsIn } = heroOnRealMap();
  world.strangers = createWorld(createMap()).strangers.filter(({ kind }) => kind === 'guard');
  const doors = thingsIn(OUTPOST, 'door').sort((a, b) => a.y - b.y);
  for (const door of doors) useThing(door, 5);
  run(world, 2, [{ type: COMMAND.WALK, x: 64.5, y: 42.5 }]);
  assert.ok(world.party.some(({ kind }) => kind === 'guard'));
});

test('the picture in the ruin and the chest of the storehouse can be reached from the camp', () => {
  for (const [plan, holds] of [[OUTPOST, 'portrait'], [STOREHOUSE, 'ring']]) {
    const { world, useThing, thingsIn } = heroOnRealMap();
    if (holds === 'portrait') {
      const sister = world.folk.find(({ kind }) => kind === 'sister');
      useThing(sister, 6);
      useThing(sister, 1);
    }
    const chest = thingsIn(plan, 'chest').find((each) => each.holds[holds]);
    useThing(chest, 8);
    if (chest.owned) useThing(chest, 2);
    assert.equal(chest.opened, true, `${holds}: stopped at ${world.hero.x.toFixed(1)}, ${world.hero.y.toFixed(1)}`);
  }
});
