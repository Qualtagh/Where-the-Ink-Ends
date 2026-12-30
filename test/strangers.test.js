import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND, EVENT } from '../src/shared/commands.js';
import { createMap } from '../src/shared/map.js';
import { usableAt } from '../src/shared/pointing.js';
import { setSolid } from '../src/shared/props.js';
import { readSave, writeSave } from '../src/shared/save.js';
import { createWorld } from '../src/shared/simulation.js';
import { openMap, run, steer } from './field.js';

const HERO = { kind: 'hero', x: 5, y: 10 };
const meeting = (kind, x, map = {}) => createWorld(openMap({ party: [HERO], strangers: [{ kind, x, y: 10 }], ...map }));
const kindsIn = (world) => world.party.map(({ kind }) => kind);
const useStranger = (world) => run(world, 2, [{ type: COMMAND.USE, targetId: world.strangers[0].id }]);

test('a dog joins whoever stands quietly beside it, but not one who runs past', () => {
  const world = meeting('dog', 9);
  run(world, 2, [steer({ moveX: 1 })]);
  assert.deepEqual(kindsIn(world), ['hero']);
  Object.assign(world.hero, { x: 8, y: 10 });
  run(world, 6, [steer({})]);
  assert.deepEqual(kindsIn(world), ['hero', 'dog']);
  assert.equal(world.strangers.length, 0);
});

test('a dog joins at once for food and eats it', () => {
  const world = meeting('dog', 7);
  world.bag.herb = 1;
  useStranger(world);
  assert.deepEqual(kindsIn(world), ['hero', 'dog']);
  assert.equal(world.bag.herb, undefined);
});

test('a cat shows that it wants milk and joins only for that', () => {
  const world = meeting('cat', 7);
  world.bag.herb = 1;
  const events = useStranger(world);
  assert.ok(events.some(({ type, words }) => type === EVENT.PICTURES_SHOWN && words.includes('milk')));
  assert.equal(world.bag.herb, 1);
  world.bag.milk = 1;
  useStranger(world);
  assert.deepEqual(kindsIn(world), ['hero', 'cat']);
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
  Object.assign(world.hero, { x: 11.5, y: 10 });
  run(world, 1);
  assert.equal(usableAt(world, 13, 9.5), null);
  assert.deepEqual(kindsIn(world), ['hero']);
  run(world, 1, [steer({ moveX: 1 })]);
  assert.deepEqual(kindsIn(world), ['hero', 'scribe']);
});

test('those not yet met and those who joined are the same after reopening', () => {
  const map = { party: [HERO], strangers: [{ kind: 'dog', x: 7, y: 10 }, { kind: 'cat', x: 20, y: 10 }] };
  const world = createWorld(openMap(map));
  run(world, 6);
  const reopened = readSave(writeSave(world), openMap(map));
  assert.deepEqual(kindsIn(reopened), ['hero', 'dog']);
  assert.deepEqual(reopened.strangers.map(({ kind, x }) => [kind, x]), [['cat', 20]]);
});

test('a world saved with everyone in the party meets nobody twice', () => {
  const old = JSON.parse(writeSave(createWorld(openMap())));
  delete old.strangers;
  delete old.front;
  const reopened = readSave(JSON.stringify(old), createMap());
  assert.equal(reopened.strangers.length, 0);
  assert.equal(new Set(kindsIn(reopened)).size, reopened.party.length);
});

test('whoever has empty hands takes up the first weapon found', () => {
  const world = createWorld(openMap({ party: [{ ...HERO, weapon: 'fists' }], props: [{ kind: 'cart', x: 7, y: 10, holds: { axe: 1 } }] }));
  run(world, 3, [{ type: COMMAND.USE, targetId: [...world.props.keys()][0] }]);
  assert.equal(world.hero.weapon, 'axe');
  assert.deepEqual(world.bag, {});
});
