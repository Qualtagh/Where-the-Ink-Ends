import assert from 'node:assert/strict';
import test from 'node:test';
import { propAt, usableAt, usableNearHero } from '../src/shared/pointing.js';
import { createWorld } from '../src/shared/simulation.js';
import { openMap } from './field.js';

test('pointing at the crown of a tree finds the tree', () => {
  const world = createWorld(openMap({ props: [{ kind: 'pine', x: 15, y: 10 }] }));
  assert.equal(propAt(world, 15, 8.2)?.kind, 'pine');
  assert.equal(propAt(world, 17, 8.2), null);
});

test('a click slightly beside a small thing still finds it', () => {
  const world = createWorld(openMap({ props: [{ kind: 'herb', x: 15, y: 10 }] }));
  assert.equal(usableAt(world, 15.8, 9.8)?.kind, 'herb');
  assert.equal(usableAt(world, 17, 9.8), null);
});

test('of two overlapping things the one in front is found', () => {
  const world = createWorld(openMap({ props: [{ kind: 'pine', x: 15, y: 11 }, { kind: 'oak', x: 15, y: 10 }] }));
  assert.equal(propAt(world, 15, 9.5).kind, 'pine');
});

test('an opened chest is no longer usable', () => {
  const world = createWorld(openMap({ props: [{ kind: 'chest', x: 6, y: 10 }] }));
  assert.equal(usableAt(world, 6, 9.7)?.kind, 'chest');
  [...world.props.values()][0].opened = true;
  assert.equal(usableAt(world, 6, 9.7), null);
  assert.equal(usableNearHero(world), null);
});
