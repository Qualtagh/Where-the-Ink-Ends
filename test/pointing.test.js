import assert from 'node:assert/strict';
import test from 'node:test';
import { clickAt } from '../src/client/deed.js';
import { COMMAND } from '../src/shared/commands.js';
import { obstacleAt, usableAt, usableNearHero } from '../src/shared/pointing.js';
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
