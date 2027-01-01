import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND, EVENT } from '../src/shared/commands.js';
import { isSolid } from '../src/shared/grid.js';
import { usableAt, usablesNear } from '../src/shared/pointing.js';
import { leaveStranger } from '../src/shared/strangers.js';
import { createWorld } from '../src/shared/simulation.js';
import { addFoe, aloneWith, openMap, run, steer } from './field.js';

const ROOM = [9, 10].flatMap((row) => [12, 13, 14, 15].map((column) => ({ column, row })));

function worldWithRoom({ dwellers = [], props = [] } = {}) {
  const world = createWorld(openMap({ props, chambers: [{ cells: ROOM, dwellers }] }));
  aloneWith(world, 'hero');
  Object.assign(world.host.hero, { x: 8, y: 10 });
  return world;
}

test('things in a chamber are out of sight until someone enters it', () => {
  const world = worldWithRoom({ props: [{ kind: 'chest', x: 14, y: 10.5, holds: {} }] });
  run(world, 0.1);
  assert.equal(usableAt(world, 14, 10.3), null);
  assert.equal(usablesNear(world, 14, 10, 3).length, 0);
  const events = run(world, 1.5, [steer({ moveX: 1 })]);
  assert.equal(events.filter(({ type }) => type === EVENT.CHAMBER_FOUND).length, 1);
  assert.equal(usableAt(world, 14, 10.3).kind, 'chest');
  assert.equal(usablesNear(world, 14, 10, 3).length, 1);
});

test('the dwellers of a chamber appear when it is found', () => {
  const world = worldWithRoom({ dwellers: [{ kind: 'spider', route: [[15, 10]], facing: 0 }] });
  run(world, 0.1);
  assert.equal(world.foes.length, 0);
  run(world, 1, [{ type: COMMAND.TOGGLE_SNEAK }]);
  Object.assign(world.host.hero, { x: 12.5, y: 10 });
  run(world, 0.1);
  assert.deepEqual(world.foes.map(({ kind }) => kind), ['spider']);
});

function worldWithLock(...wanted) {
  const props = [
    ...wanted.map((lit, i) => ({ kind: 'candle', x: 7 + i, y: 10, lit: false, lock: 'a', wanted: lit })),
    { kind: 'secretDoor', x: 20.5, y: 10.5, column: 20, row: 10, lock: 'a' },
    { kind: 'secretDoor', x: 30.5, y: 10.5, column: 30, row: 10, lock: 'b' },
  ];
  const world = createWorld(openMap({ props }));
  aloneWith(world, 'hero');
  const candles = [...world.props.values()].filter(({ kind }) => kind === 'candle');
  const light = (i) => run(world, 1.5, [{ type: COMMAND.USE, targetId: candles[i].id }]);
  return { world, light, isShut: (x) => isSolid(world.map.grid, x, 10.5) };
}

test('a secret door opens once exactly the wanted candles burn', () => {
  const { light, isShut } = worldWithLock(true, false, true);
  light(0);
  light(1);
  light(2);
  assert.equal(isShut(20.5), true);
  light(1);
  assert.equal(isShut(20.5), false);
});

test('a wrong change stirs the door and the right one only opens it', () => {
  const { light } = worldWithLock(true, true);
  const stirred = (events) => events.filter(({ type }) => type === EVENT.LOCK_STIRRED).map(({ door }) => door.lock);
  assert.deepEqual(stirred(light(0)), ['a']);
  assert.deepEqual(stirred(light(1)), []);
});

test('someone shut in behind the door calls out, and tells more the second time', () => {
  const { world, light } = worldWithLock(true, true, true);
  const said = (events) => events.filter(({ type }) => type === EVENT.SPOKE).map(({ line }) => line);
  assert.deepEqual(said(light(0)), []);
  leaveStranger(world, { kind: 'scribe', x: 22, y: 10 });
  world.strangers[0].unseen = true;
  const [first, second] = [said(light(0)), said(light(1))];
  assert.equal(first.length, 1);
  assert.equal(second.length, 1);
  assert.notEqual(first[0], second[0]);
});

test('someone shut in calls through the wall when steps come near, and then only knocks', () => {
  const { world } = worldWithLock(true);
  leaveStranger(world, { kind: 'scribe', x: 22, y: 10 });
  world.strangers[0].unseen = true;
  const heard = (events, wanted) => events.filter(({ type }) => type === wanted).length;
  const afar = run(world, 1);
  assert.equal(heard(afar, EVENT.KNOCKED), 0);
  Object.assign(world.host.hero, { x: 17, y: 10 });
  const near = run(world, 10);
  assert.equal(heard(near, EVENT.SPOKE), 1);
  assert.equal(heard(near, EVENT.KNOCKED), 2);
});

test('candles open only the door of their own lock', () => {
  const { light, isShut } = worldWithLock(true);
  light(0);
  assert.equal(isShut(20.5), false);
  assert.equal(isShut(30.5), true);
});

test('a rhino breaks a brick wall to reach the party but not a cliff', () => {
  const wallLeft = (kind) => {
    const props = Array.from({ length: 20 }, (_, row) => ({ kind, x: 12.5, y: row + 0.5, column: 12, row }));
    const world = createWorld(openMap({ props }));
    aloneWith(world, 'hero');
    Object.assign(world.host.hero, { x: 9, health: 1e6, maxHealth: 1e6 });
    addFoe(world, 'rhino', 14.5, 10);
    run(world, 12);
    return world.props.size;
  };
  assert.ok(wallLeft('wall') < 20);
  assert.equal(wallLeft('cliff'), 20);
});
