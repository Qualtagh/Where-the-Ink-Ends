import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND, EVENT, ORDER } from '../src/shared/commands.js';
import { createMap } from '../src/shared/map.js';
import { createWorld, SLOW_SECONDS, step } from '../src/shared/simulation.js';
import { addFoe, openMap } from './field.js';

const FRAME = 1 / 60;

function run(world, seconds, commands = []) {
  const events = [];
  step(world, FRAME, commands);
  events.push(...world.events);
  for (let time = FRAME; time < seconds; time += FRAME) {
    step(world, FRAME);
    events.push(...world.events);
  }
  return events;
}

function steer(changes) {
  return { type: COMMAND.STEER, steering: { moveX: 0, moveY: 0, aimX: 39, aimY: 10, attack: false, ...changes } };
}

function aloneWith(world, ...kinds) {
  world.party = world.party.filter(({ kind }) => kinds.includes(kind));
  return world.party;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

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
  assert.ok(world.party.every((member) => distance(member, world.hero) < 6));
});

test('an ordered companion goes around a wall and stays there', () => {
  const world = createWorld(openMap({ walls: [[15, 0, 16, 16]] }));
  const [, guard] = aloneWith(world, 'hero', 'guard');
  run(world, 9, [{ type: COMMAND.SELECT, slots: [1] }, { type: COMMAND.GO, x: 22, y: 5 }]);
  assert.ok(distance(guard, { x: 22, y: 5 }) < 1);
});

test('only chosen companions take an order', () => {
  const world = createWorld(openMap());
  run(world, FRAME, [{ type: COMMAND.SELECT, slots: [2] }, { type: COMMAND.GO, x: 20, y: 10 }]);
  assert.deepEqual(world.party.map(({ order }) => order.type), [ORDER.FOLLOW, ORDER.FOLLOW, ORDER.HOLD, ORDER.FOLLOW, ORDER.FOLLOW]);
});

test('a called companion returns to the hero', () => {
  const world = createWorld(openMap());
  const [, guard] = aloneWith(world, 'hero', 'guard');
  run(world, 4, [{ type: COMMAND.GO, x: 22, y: 10 }]);
  run(world, 5, [{ type: COMMAND.FOLLOW }]);
  assert.ok(distance(guard, world.hero) < 4);
});

test('a companion sent at a distant foe kills it and then returns', () => {
  const world = createWorld(openMap());
  const [, guard] = aloneWith(world, 'hero', 'guard');
  const foe = addFoe(world, 'rat', 25, 10, { speed: 0 });
  run(world, 6, [{ type: COMMAND.STRIKE, targetId: foe.id }]);
  assert.equal(foe.health, 0);
  run(world, 5);
  assert.equal(guard.order.type, ORDER.FOLLOW);
  assert.ok(distance(guard, world.hero) < 4);
});

test('an arrow stops at a wall', () => {
  const world = createWorld(openMap({ walls: [[10, 8, 11, 12]] }));
  aloneWith(world, 'hero');
  Object.assign(world.hero, { x: 6, y: 10 });
  const foe = addFoe(world, 'bull', 14, 10, { speed: 0 });
  run(world, 1, [steer({ attack: true })]);
  assert.equal(foe.health, foe.maxHealth);
});

test('a fireball hurts every foe around its goal', () => {
  const world = createWorld(openMap());
  aloneWith(world, 'scribe');
  const near = addFoe(world, 'bull', 12, 10, { speed: 0 });
  const beside = addFoe(world, 'bull', 13, 10, { speed: 0 });
  const away = addFoe(world, 'bull', 18, 10, { speed: 0 });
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
  const world = createWorld(openMap({ nests: [{ x: 30, y: 10, brood: 5, pace: 0.1 }] }));
  world.nests[0].awake = true;
  for (const member of world.party) Object.assign(member, { x: 24, y: 10, health: 0 });
  addFoe(world, 'rat', 26, 10);
  run(world, 3.5);
  assert.ok(world.party.every((member) => member.health === member.maxHealth && distance(member, world.map.camp) < 5));
  assert.equal(world.foes.length, 0);
  assert.equal(world.nests[0].awake, false);
});

test('companions leave a sleeping nest alone until told to strike it', () => {
  const world = createWorld(openMap({ width: 60, nests: [{ x: 18, y: 10, brood: 0, pace: 1 }] }));
  aloneWith(world, 'hero', 'guard');
  const [nest] = world.nests;
  Object.assign(world.party[0], { x: 7, y: 10 });
  Object.assign(world.party[1], { x: 7.5, y: 10 });
  run(world, 2);
  assert.equal(nest.health, nest.maxHealth);
  run(world, 6, [{ type: COMMAND.STRIKE, targetId: nest.id }]);
  assert.ok(nest.health < nest.maxHealth);
});

test('a nest wakes when the party comes near and hatches no more than its brood', () => {
  const world = createWorld(openMap({ width: 60, nests: [{ x: 45, y: 10, brood: 6, pace: 0.05 }] }));
  run(world, 1);
  assert.equal(world.foes.length, 0);
  for (const member of world.party) Object.assign(member, { x: 38, health: 1e6, maxHealth: 1e6, damage: 0 });
  const events = run(world, 2);
  assert.equal(world.foes.length, 6);
  assert.equal(events.filter(({ type }) => type === EVENT.NEST_WOKE).length, 1);
});

test('foes give up the chase far from their nest', () => {
  const world = createWorld(openMap({ width: 100, nests: [] }));
  const nest = { x: 90, y: 10, health: 1, left: 0 };
  const foe = addFoe(world, 'rat', 20, 10, { nest });
  run(world, 4);
  assert.ok(foe.x > 25);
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

test('the party can walk from the camp to every nest', () => {
  const world = createWorld(createMap());
  world.nests.forEach((nest) => { nest.left = 0; });
  step(world, FRAME);
  for (const nest of world.nests) {
    const [, guard] = world.party;
    Object.assign(guard, { x: world.hero.x, y: world.hero.y, health: 1e6, maxHealth: 1e6, damage: 0 });
    guard.speed = 20;
    run(world, 12, [{ type: COMMAND.SELECT, slots: [1] }, { type: COMMAND.GO, x: nest.x, y: nest.y }]);
    assert.ok(distance(guard, nest) < 4, `stopped at ${guard.x.toFixed(1)}, ${guard.y.toFixed(1)}`);
  }
});
