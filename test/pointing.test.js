import assert from 'node:assert/strict';
import test from 'node:test';
import { obstacleAt, usableAt, usableNearHero } from '../src/shared/pointing.js';
import { createWorld } from '../src/shared/simulation.js';
import { openMap } from './field.js';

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

test('an opened chest is no longer usable', () => {
  const world = createWorld(openMap({ props: [{ kind: 'chest', x: 6, y: 10 }] }));
  assert.equal(usableAt(world, 6, 9.7)?.kind, 'chest');
  [...world.props.values()][0].opened = true;
  assert.equal(usableAt(world, 6, 9.7), null);
  assert.equal(usableNearHero(world), null);
});
