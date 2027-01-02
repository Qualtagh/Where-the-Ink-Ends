import assert from 'node:assert/strict';
import test from 'node:test';
import { clickAt, startDeed } from '../src/client/deed.js';
import { COMMAND } from '../src/shared/commands.js';
import { obstacleAt, usableAt, usableNearHero } from '../src/shared/pointing.js';
import { enter } from '../src/shared/players.js';
import { createProfile } from '../src/shared/profile.js';
import { createWorld } from '../src/shared/simulation.js';
import { addFoe, aloneWith, openMap } from './field.js';

test('a click slightly beside a small thing still finds it', () => {
  const world = createWorld(openMap({ props: [{ kind: 'herb', x: 15, y: 10 }] }));
  assert.equal(usableAt(world, 15.8, 9.8)?.kind, 'herb');
  assert.equal(usableAt(world, 17, 9.8), null);
});

test('the foot of a tree is an obstacle, and its crown is not', () => {
  const world = createWorld(openMap({ props: [{ kind: 'pine', x: 15, y: 10 }] }));
  assert.equal(obstacleAt(world, 15.2, 9.5)?.kind, 'pine');
  assert.equal(obstacleAt(world, 15, 7.5), null);
});

function clickOn(kind, { weapon = 'sword', foeAt = null } = {}) {
  const world = createWorld(openMap({ props: [{ kind, x: 8, y: 10 }] }));
  const [hero] = aloneWith(world, 'hero');
  Object.assign(hero, { x: 6, y: 10, weapon });
  if (foeAt) addFoe(world, 'rat', foeAt, 10);
  return clickAt(world, world.host, { x: 8, y: 9.7 });
}

test('a click on what the weapon cannot harm starts no blow', () => {
  assert.equal(clickOn('stump', { weapon: 'fists' }).isAttack, false);
  assert.equal(clickOn('stump', { weapon: 'axe' }).isAttack, true);
});

test('a click uses a sign during a fight', () => {
  assert.equal(clickOn('sign', { foeAt: 12 }).command?.type, COMMAND.USE);
});

test('a click on a bed or a table during a fight attacks', () => {
  for (const kind of ['bed', 'table']) {
    assert.equal(clickOn(kind).command?.type, COMMAND.USE);
    assert.equal(clickOn(kind, { foeAt: 12 }).isAttack, true);
  }
});

test('a click on a foe beside a sign attacks', () => {
  assert.equal(clickOn('sign', { foeAt: 8.4 }).isAttack, true);
});

test('an opened chest is no longer usable', () => {
  const world = createWorld(openMap({ props: [{ kind: 'chest', x: 6, y: 10 }] }));
  assert.equal(usableAt(world, 6, 9.7)?.kind, 'chest');
  [...world.props.values()][0].opened = true;
  assert.equal(usableAt(world, 6, 9.7), null);
  assert.equal(usableNearHero(world, world.host.hero), null);
});

function besideFriend(layout) {
  const world = createWorld(openMap({ party: [{ kind: 'hero', x: 5, y: 10 }, { kind: 'dog', x: 9, y: 10 }], ...layout }));
  const friend = enter(world, createProfile({ name: 'Mara' }));
  Object.assign(friend.hero, { x: 7, y: 10 });
  return { world, friend, clickOn: ({ x, y }) => clickAt(world, world.host, { x, y: y - 0.8 }) };
}

test('a click on another player\'s hero uses it, and in a fight attacks', () => {
  const { world, friend, clickOn } = besideFriend();
  assert.deepEqual(clickOn(friend.hero).command, { type: COMMAND.USE, targetId: friend.hero.id });
  addFoe(world, 'rat', 12, 10);
  assert.equal(clickOn(friend.hero).isAttack, true);
});

test('a touch on another player\'s hero uses it, and in a fight walks there', () => {
  const { world, friend } = besideFriend();
  const touch = () => {
    const sent = [];
    startDeed(world, world.host, () => ({ x: friend.hero.x, y: friend.hero.y - 0.8 }), (command) => sent.push(command.type));
    return sent;
  };
  assert.deepEqual(touch(), [COMMAND.USE]);
  addFoe(world, 'rat', 12, 10);
  assert.deepEqual(touch(), [COMMAND.WALK]);
});

test('a click on one\'s own companion does not use it', () => {
  const { world, clickOn } = besideFriend();
  assert.equal(clickOn(world.host.party[1]).command, null);
});

test('a thing nearby is found before a friend who stands closer', () => {
  const near = ({ world }) => usableNearHero(world, world.host.hero);
  const alone = besideFriend();
  assert.equal(near(alone), alone.friend.hero);
  assert.equal(near(besideFriend({ props: [{ kind: 'herb', x: 5, y: 12.2 }] })).kind, 'herb');
});
