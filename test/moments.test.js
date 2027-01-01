import assert from 'node:assert/strict';
import test from 'node:test';
import { MOST_KEPT } from '../src/client/moments.js';
import { createMomentKeeper } from '../src/client/moment-keeper.js';
import { createGameStore } from '../src/client/game-store.js';
import { COMMAND } from '../src/shared/commands.js';
import { createWorld } from '../src/shared/simulation.js';
import { addFoe, FRAME, openMap, run, storageOf } from './field.js';

const MINUTE = 60_000;

function clockwork(room) {
  const clock = { at: 0 };
  const storage = storageOf(room);
  storage.setItem('where-the-ink-ends.games', JSON.stringify([{ id: 'game' }]));
  return { clock, moments: createGameStore(storage, () => clock.at).momentsOf('game') };
}

test('after hours of play the moments reach from a few minutes back to an hour or more', () => {
  const { clock, moments } = clockwork();
  for (let i = 0; i < 80; i += 1) {
    clock.at += 3 * MINUTE;
    moments.record(`world ${i}`, '');
  }
  const ages = moments.list().map(({ at }) => (clock.at - at) / MINUTE);
  assert.ok(ages.length <= 6);
  assert.ok(ages.some((age) => age > 0 && age <= 6));
  assert.ok(Math.max(...ages) >= 60);
  for (const { id } of moments.list()) assert.match(moments.textOf(id), /^world/);
});

test('a moment kept by hand outlasts the automatic ones', () => {
  const { clock, moments } = clockwork();
  moments.record('mine', '', { kept: true });
  for (let i = 0; i < 30; i += 1) {
    clock.at += MINUTE;
    moments.record('automatic', '');
  }
  assert.equal(moments.textOf(moments.list().find(({ kept }) => kept).id), 'mine');
});

test('there is a place for a new moment once an old one is forgotten', () => {
  const { moments } = clockwork();
  for (let i = 0; i < MOST_KEPT; i += 1) moments.record('mine', '', { kept: true });
  assert.equal(moments.canKeep(), false);
  moments.remove(moments.list()[0].id);
  assert.equal(moments.canKeep(), true);
});

test('when the browser has no more room, the oldest automatic moment gives way', () => {
  const { moments } = clockwork(1000);
  for (const letter of 'abcd') moments.record(letter.repeat(300), '');
  const texts = moments.list().map(({ id }) => moments.textOf(id)[0]);
  assert.equal(texts.at(-1), 'd');
  assert.ok(!texts.includes('a'));
});

function keeperIn(layout) {
  const world = createWorld(openMap(layout));
  const { moments } = clockwork();
  return { world, moments, keeper: createMomentKeeper(world, moments, () => '') };
}

test('a moment is marked before others\' goods are taken', () => {
  const { world, moments, keeper } = keeperIn({ props: [{ kind: 'chest', x: 9, y: 10, owned: true, holds: { ring: 1 } }] });
  const [chest] = world.props.values();
  run(world, 1, [{ type: COMMAND.USE, targetId: chest.id }]);
  keeper.update(FRAME);
  run(world, 1, [{ type: COMMAND.USE, targetId: chest.id }]);
  assert.equal(chest.opened, true);
  const [moment] = moments.list();
  assert.equal(JSON.parse(moments.textOf(moment.id)).props[0].opened, false);
});

test('no moment is marked by itself in the middle of danger', () => {
  const { world, moments, keeper } = keeperIn({});
  const foe = addFoe(world, 'rat', world.host.hero.x + 4, world.host.hero.y);
  keeper.update(1000);
  assert.equal(moments.list().length, 0);
  world.foes = world.foes.filter((other) => other !== foe);
  keeper.update(FRAME);
  assert.equal(moments.list().length, 1);
});
