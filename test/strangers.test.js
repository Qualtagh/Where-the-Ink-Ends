import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND, EVENT } from '../src/shared/commands.js';
import { createMap } from '../src/shared/map.js';
import { SKY } from '../src/shared/night.js';
import { usableAt } from '../src/shared/pointing.js';
import { setSolid } from '../src/shared/props.js';
import { readSave, writeSave } from '../src/shared/save.js';
import { createWorld } from '../src/shared/simulation.js';
import { addFoe, aloneWith, FRAME, openMap, reopen, run, steer } from './field.js';

const HERO = { kind: 'hero', x: 5, y: 10 };
const meeting = (kind, x, map = {}) => createWorld(openMap({ party: [HERO], strangers: [{ kind, x, y: 10 }], ...map }));
const kindsIn = (world) => world.party.map(({ kind }) => kind);
const useStranger = (world) => run(world, 2, [{ type: COMMAND.USE, targetId: world.strangers[0].id }]);

test('a dog wants a bone, joins only for that and eats it', () => {
  const world = meeting('dog', 7);
  world.host.bag.herb = 1;
  const events = useStranger(world);
  assert.ok(events.some(({ type, words }) => type === EVENT.PICTURES_SHOWN && words.includes('bone')));
  assert.deepEqual(kindsIn(world), ['hero']);
  world.host.bag.bone = 1;
  useStranger(world);
  assert.deepEqual(kindsIn(world), ['hero', 'dog']);
  assert.equal(world.host.bag.bone, undefined);
});

const bonesOf = (world, fallen) => {
  for (let i = 0; i < fallen; i += 1) addFoe(world, 'hollow', 30, 2 + (i % 16), { health: 0 });
  run(world, 0.02);
  return world.drops.filter(({ item }) => item === 'bone').length;
};

test('the first skeleton to fall leaves a bone while a dog wants one', () => {
  for (let skipped = 0; skipped < 10; skipped += 1) {
    const world = meeting('dog', 7);
    world.nextId += skipped;
    assert.equal(bonesOf(world, 1), 1);
  }
});

test('a skeleton hardly ever leaves a bone when no dog wants one', () => {
  const bones = bonesOf(meeting('cat', 7), 1000);
  assert.ok(bones > 0 && bones < 50);
});

test('a bone heals the dog and nobody else', () => {
  const world = createWorld(openMap());
  const [hero, dog] = aloneWith(world, 'hero', 'dog');
  world.host.bag.bone = 2;
  hero.health = 10;
  const giveToHero = { type: COMMAND.APPLY, item: 'bone', slot: world.party.indexOf(hero) };
  run(world, FRAME, [giveToHero]);
  assert.equal(world.host.bag.bone, 2);
  Object.assign(dog, { health: 10, wounds: 10 });
  run(world, FRAME, [giveToHero]);
  assert.equal(world.host.bag.bone, 1);
  assert.ok(dog.health > 20 && hero.health < 15);
});

test('a cat shows that it wants milk and joins only for that', () => {
  const world = meeting('cat', 7);
  world.host.bag.herb = 1;
  const events = useStranger(world);
  assert.ok(events.some(({ type, words }) => type === EVENT.PICTURES_SHOWN && words.includes('milk')));
  assert.equal(world.host.bag.herb, 1);
  world.host.bag.milk = 1;
  useStranger(world);
  assert.deepEqual(kindsIn(world), ['hero', 'cat']);
});

test('a cow gives milk at the first asking and then only the next day', () => {
  const world = createWorld(openMap({ party: [HERO], folk: [{ kind: 'cow', x: 7, y: 10 }] }));
  const milk = () => run(world, 1, [{ type: COMMAND.USE, targetId: world.folk[0].id }]);
  milk();
  milk();
  assert.equal(world.host.bag.milk, 1);
  world.time += SKY.day + SKY.night;
  milk();
  assert.equal(world.host.bag.milk, 2);
});

test('a prisoner joins once the door between them opens', () => {
  const props = Array.from({ length: 20 }, (_, y) => ({ kind: y === 10 ? 'door' : 'wall', x: 8.5, y: y + 0.5, column: 8, row: y, shut: y === 10 }));
  const world = meeting('guard', 10, { party: [{ ...HERO, x: 7.4, y: 10.5 }], props });
  run(world, 3);
  assert.deepEqual(kindsIn(world), ['hero']);
  setSolid(world, [...world.props.values()].find(({ kind }) => kind === 'door'), false);
  const events = run(world, 0.5);
  assert.deepEqual(kindsIn(world), ['hero', 'guard']);
  assert.ok(events.some(({ type }) => type === EVENT.SPOKE));
});

test('someone in a chamber is met only after it is found', () => {
  const cells = [9, 10].flatMap((row) => [12, 13, 14].map((column) => ({ column, row })));
  const world = createWorld(openMap({ party: [HERO], places: [{ name: 'here', props: [], sentries: [], strangers: [{ kind: 'scribe', x: 13, y: 10 }], chambers: [{ cells, dwellers: [] }] }] }));
  Object.assign(world.host.hero, { x: 11.5, y: 10 });
  run(world, 1);
  assert.equal(usableAt(world, 13, 9.5), null);
  assert.deepEqual(kindsIn(world), ['hero']);
  run(world, 1, [steer({ moveX: 1 })]);
  assert.deepEqual(kindsIn(world), ['hero', 'scribe']);
});

test('those not yet met and those who joined are the same after reopening', () => {
  const map = { party: [HERO], strangers: [{ kind: 'dog', x: 7, y: 10 }, { kind: 'cat', x: 20, y: 10 }] };
  const world = createWorld(openMap(map));
  world.host.bag.bone = 1;
  useStranger(world);
  const reopened = reopen(world, openMap(map));
  assert.deepEqual(kindsIn(reopened), ['hero', 'dog']);
  assert.deepEqual(reopened.strangers.map(({ kind, x }) => [kind, x]), [['cat', 20]]);
});

test('a world saved with everyone in the party meets nobody twice', () => {
  const world = createWorld(openMap());
  const old = JSON.parse(writeSave(world));
  delete old.strangers;
  delete old.front;
  const reopened = reopen(world, createMap(), JSON.stringify(old));
  assert.equal(reopened.strangers.length, 0);
  assert.equal(new Set(kindsIn(reopened)).size, reopened.party.length);
});

test('whoever has empty hands takes up the first weapon found', () => {
  const world = createWorld(openMap({ party: [{ ...HERO, weapon: 'fists' }], props: [{ kind: 'cart', x: 7, y: 10, holds: { axe: 1 } }] }));
  run(world, 3, [{ type: COMMAND.USE, targetId: [...world.props.keys()][0] }]);
  assert.equal(world.host.hero.weapon, 'axe');
  assert.deepEqual(world.host.bag, {});
});

test('the old woman speaks first, once, when someone comes to the camp', () => {
  const world = createWorld(openMap({ party: [HERO], folk: [{ kind: 'elder', x: 9, y: 10, greets: 6 }] }));
  const spoken = run(world, 3).filter(({ type }) => type === EVENT.SPOKE);
  assert.equal(spoken.length, 1);
});
