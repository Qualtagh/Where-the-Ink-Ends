import assert from 'node:assert/strict';
import test from 'node:test';
import { leaveWorld, openWorld, storeWorld } from '../src/client/world-store.js';
import { COMMAND, ORDER } from '../src/shared/commands.js';
import { collect } from '../src/shared/drops.js';
import { isSolid } from '../src/shared/grid.js';
import { ignite } from '../src/shared/props.js';
import { readSave, writeSave } from '../src/shared/save.js';
import { createWorld } from '../src/shared/simulation.js';
import { addFoe, aloneWith, distance, FRAME, openMap, run, steer } from './field.js';

const NEST = Object.freeze({ x: 30, y: 10, health: 60, brood: 5, pace: 0.1, reward: { crossbow: 1 } });

function reopen(world, layout) {
  return readSave(writeSave(world), openMap(layout));
}

function storageWith(entries = {}) {
  const stored = new Map(Object.entries(entries));
  return { stored, getItem: (key) => stored.get(key) ?? null, setItem: (key, text) => stored.set(key, text), removeItem: (key) => stored.delete(key) };
}

test('a reopened battle goes on exactly as it would have', () => {
  const layout = { nests: [{ ...NEST, x: 14, brood: 40 }], turrets: [{ x: 9, y: 6 }], props: [{ kind: 'pine', x: 12, y: 14 }] };
  const world = createWorld(openMap(layout));
  run(world, 1.5, [steer({ attack: true, aimX: 14 })]);
  world.flowAge = Infinity;
  const reopened = reopen(world, layout);
  assert.ok(world.foes.length > 0 && world.shots.length > 0);
  for (const each of [world, reopened]) run(each, 2, [steer({ attack: true, aimX: 14 })]);
  assert.ok(reopened.foes.length > 0);
  assert.deepEqual(JSON.parse(writeSave(reopened)), JSON.parse(writeSave(world)));
});

test('the party comes back where it stood, wearing and carrying what it had', () => {
  const world = createWorld(openMap());
  world.bag = { crown: 1, herb: 3 };
  Object.assign(world.party[1], { x: 20, y: 12, health: 17 });
  run(world, FRAME, [{ type: COMMAND.EQUIP, slot: 1, item: 'crown' }, { type: COMMAND.PLAY, slot: 2 }, { type: COMMAND.ASSIGN, index: 4, item: 'herb' }]);
  const reopened = reopen(world);
  const [, guard] = reopened.party;
  assert.ok(distance(guard, world.party[1]) === 0);
  assert.equal(guard.health, world.party[1].health);
  assert.equal(guard.gear.head, 'crown');
  assert.equal(guard.might, world.party[1].might);
  assert.equal(reopened.hero, reopened.party[2]);
  assert.deepEqual(reopened.bag, { helmet: 1, herb: 3 });
  assert.equal(reopened.quick[4], 'herb');
});

test('a place bared by hand is still kept bare after reopening', () => {
  const world = createWorld(openMap());
  aloneWith(world, 'hero');
  run(world, FRAME, [{ type: COMMAND.UNEQUIP, slot: 0, place: 'body' }]);
  const reopened = reopen(world);
  collect(reopened, 'vest', 1, 5, 10);
  assert.equal(reopened.hero.gear.body, undefined);
});

test('a felled tree stays a stump and a closed door stays closed', () => {
  const layout = { props: [{ kind: 'pine', x: 7, y: 10 }, { kind: 'door', x: 3, y: 10 }, { kind: 'rock', x: 12, y: 10 }] };
  const world = createWorld(openMap(layout));
  aloneWith(world, 'hero');
  Object.assign(world.hero, { x: 6, y: 10 });
  world.bag.axe = 1;
  const door = [...world.props.values()].find(({ kind }) => kind === 'door');
  run(world, 0.9, [{ type: COMMAND.EQUIP, slot: 0, item: 'axe' }, steer({ aimX: 7, attack: true })]);
  run(world, 3, [steer({}), { type: COMMAND.USE, targetId: door.id }]);
  const reopened = reopen(world, layout);
  assert.deepEqual([...reopened.props.values()].map(({ kind }) => kind).sort(), ['door', 'rock', 'stump']);
  assert.ok(isSolid(reopened.map.grid, 3, 10));
  assert.ok(isSolid(reopened.map.grid, 12, 9.8));
});

test('a fire goes on burning after reopening', () => {
  const layout = { props: [{ kind: 'pine', x: 20, y: 10 }] };
  const world = createWorld(openMap(layout));
  const [pine] = world.props.values();
  ignite(world, pine);
  run(world, 1);
  assert.equal(pine.burning, true);
  const reopened = reopen(world, layout);
  run(reopened, 10);
  assert.ok([...reopened.props.values()].every(({ kind }) => kind !== 'pine'));
});

test('companions keep out of a fire that was burning before reopening', () => {
  const layout = { props: [{ kind: 'pine', x: 12, y: 10 }] };
  const world = createWorld(openMap(layout));
  ignite(world, [...world.props.values()][0]);
  const reopened = reopen(world, layout);
  const [, guard] = aloneWith(reopened, 'hero', 'guard');
  Object.assign(guard, { x: 9, y: 10 });
  guard.order = { type: ORDER.STAY, x: 16, y: 10 };
  run(reopened, 2);
  assert.equal(guard.health, guard.maxHealth);
  run(reopened, 6);
  assert.ok(reopened.map.grid.hot.every((count) => count === 0));
});

test('the hero goes on fighting the chosen foe after reopening', () => {
  const layout = { nests: [{ ...NEST, x: 38, brood: 0 }] };
  const world = createWorld(openMap(layout));
  aloneWith(world, 'hero');
  const foe = addFoe(world, 'rat', 25, 10, { speed: 0, nest: world.nests[0] });
  run(world, 0.2, [{ type: COMMAND.FIGHT, targetId: foe.id }]);
  const reopened = reopen(world, layout);
  assert.equal(reopened.hero.order.target, reopened.foes[0]);
  run(reopened, 6);
  assert.equal(reopened.foes.length, 0);
});

test('an order whose target is gone is dropped', () => {
  const layout = { props: [{ kind: 'herb', x: 16, y: 10 }] };
  const world = createWorld(openMap(layout));
  const [herb] = world.props.values();
  run(world, FRAME, [{ type: COMMAND.USE, targetId: herb.id }]);
  world.props.delete(herb.id);
  assert.equal(reopen(world, layout).hero.order.type, ORDER.FOLLOW);
});

test('a closed nest stays closed', () => {
  const layout = { nests: [NEST] };
  const world = createWorld(openMap(layout));
  world.nests[0].health = 0;
  run(world, FRAME);
  const reopened = reopen(world, layout);
  Object.assign(reopened.hero, { x: 28, y: 10 });
  run(reopened, 2);
  assert.equal(reopened.nests[0].closed, true);
  assert.equal(reopened.foes.length, 0);
});

const ROOM = [{ column: 20, row: 9 }, { column: 20, row: 10 }];
const GUARDED = Object.freeze({
  name: 'fort',
  plan: { left: 18, top: 8, rows: ['#####', '#...#', '#....', '#####'] },
  props: [{ kind: 'wall', x: 18.5, y: 9.5, column: 18, row: 9 }, { kind: 'chest', x: 20.5, y: 10.5, holds: {} }],
  sentries: [{ kind: 'hollow', route: [[30, 5], [34, 5]] }],
  chambers: [{ cells: ROOM, dwellers: [] }],
});

test('a sentry keeps its round and its suspicion', () => {
  const layout = { places: [GUARDED] };
  const world = createWorld(openMap(layout));
  run(world, 4, [{ type: COMMAND.TOGGLE_SNEAK }]);
  world.foes[0].notice = 0.5;
  const reopened = reopen(world, layout);
  assert.equal(reopened.sneaking, true);
  assert.equal(reopened.foes.length, 1);
  for (const each of [world, reopened]) run(each, 3);
  assert.ok(distance(reopened.foes[0], world.foes[0]) < 0.3);
  assert.equal(reopened.foes[0].awake, false);
});

test('an alarmed sentry keeps its shield', () => {
  const layout = { places: [GUARDED] };
  const world = createWorld(openMap(layout));
  world.foes[0].provoked = true;
  run(world, FRAME);
  const [sentry] = reopen(world, layout).foes;
  assert.deepEqual([sentry.gear, sentry.armour, sentry.damage], [world.foes[0].gear, world.foes[0].armour, world.foes[0].damage]);
  assert.ok(sentry.armour > 0);
});

test('a felled sentry stays felled and a found chamber stays open', () => {
  const layout = { places: [GUARDED] };
  const world = createWorld(openMap(layout));
  aloneWith(world, 'hero');
  Object.assign(world.hero, { x: 20.5, y: 9.5 });
  world.foes[0].health = 0;
  run(world, FRAME);
  const reopened = reopen(world, layout);
  assert.equal(reopened.foes.length, 0);
  assert.equal(reopened.chambers[0].found, true);
  assert.ok([...reopened.props.values()].every(({ unseen }) => !unseen));
});

test('a chamber not yet found is still hidden after reopening', () => {
  const layout = { places: [GUARDED] };
  const reopened = reopen(createWorld(openMap(layout)), layout);
  assert.equal(reopened.chambers[0].found, false);
  assert.equal([...reopened.props.values()].find(({ kind }) => kind === 'chest').unseen, true);
});

test('a place added to the map after the save is built where trees and people stood', () => {
  const world = createWorld(openMap({ places: [], props: [{ kind: 'pine', x: 20, y: 10 }, { kind: 'pine', x: 30, y: 15 }] }));
  aloneWith(world, 'hero');
  Object.assign(world.hero, { x: 18.5, y: 9.5 });
  const old = JSON.parse(writeSave(world));
  for (const fact of ['places', 'foundChambers', 'nextSentryId', 'sneaking']) delete old[fact];
  const reopened = readSave(JSON.stringify(old), openMap({ places: [GUARDED] }));
  assert.deepEqual([...reopened.props.values()].map(({ kind }) => kind).sort(), ['chest', 'pine', 'wall']);
  assert.ok(!isSolid(reopened.map.grid, reopened.hero.x, reopened.hero.y));
  run(reopened, 1);
  assert.deepEqual(reopened.foes.map(({ kind, id }) => [kind, Number.isInteger(id)]), [['hollow', true]]);
  assert.deepEqual(reopen(reopened, { places: [GUARDED] }).foes.length, 1);
});

test('a nest added to the map after the save is there on reopening', () => {
  const world = createWorld(openMap({ nests: [NEST] }));
  const reopened = reopen(world, { nests: [NEST, { ...NEST, x: 35 }] });
  assert.equal(reopened.nests[1].health, NEST.health);
});

test('a first visit finds no world and the next one continues the one begun', () => {
  const storage = storageWith();
  assert.equal(openWorld(storage), null);
  const world = createWorld();
  run(world, 1, [steer({ moveX: 1 }), { type: COMMAND.TOGGLE_NIGHT }]);
  storeWorld(world, storage);
  const reopened = openWorld(storage);
  assert.equal(reopened.night, true);
  assert.ok(distance(reopened.hero, world.hero) === 0);
});

test('a world left behind is not opened again, even when it is saved once more', () => {
  const storage = storageWith();
  const world = createWorld();
  run(world, 0.1, [{ type: COMMAND.TOGGLE_NIGHT }]);
  leaveWorld(storage);
  storeWorld(world, storage);
  assert.equal(openWorld(storage), null);
  storeWorld(createWorld(), storage);
  assert.equal(openWorld(storage).night, false);
});

test('a save that cannot be read is set aside instead of being lost', (t) => {
  t.mock.method(console, 'error', () => {});
  const storage = storageWith();
  storeWorld(createWorld(openMap()), storage);
  const [key] = storage.stored.keys();
  storage.setItem(key, '{"version":');
  assert.equal(openWorld(storage), null);
  storeWorld(createWorld(openMap()), storage);
  assert.ok([...storage.stored.values()].includes('{"version":'));
});
