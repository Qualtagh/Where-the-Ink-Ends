import assert from 'node:assert/strict';
import test from 'node:test';
import { HEAD_SHAPES } from '../src/client/art/head-shapes.js';
import { FACES, GENDERS, HAIRCUTS, properName, randomLook } from '../src/shared/looks.js';
import { createWorld } from '../src/shared/simulation.js';
import { openMap, reopen } from './field.js';

test('the name and look chosen at the start come back with the world', () => {
  const world = createWorld(openMap());
  const look = randomLook('woman');
  Object.assign(world.host.hero, { name: 'Mara', look });
  const { hero } = reopen(world, openMap()).host;
  assert.equal(hero.name, 'Mara');
  assert.deepEqual(hero.look, look);
});

test('a hero from before looks could be chosen keeps the old name and look', () => {
  const world = createWorld(openMap());
  const { hero } = reopen(world, openMap()).host;
  assert.equal(hero.name, world.host.hero.name);
  assert.equal(hero.look, undefined);
});

test('every face and haircut on offer can be drawn', () => {
  assert.deepEqual(FACES.filter((face) => !HEAD_SHAPES.faces[face]), []);
  assert.deepEqual(HAIRCUTS.filter((haircut) => !HEAD_SHAPES.hair[haircut]), []);
});

test('a name loses its spare spaces, and spaces alone are no name', () => {
  assert.equal(properName('  Anna   Maria '), 'Anna Maria');
  assert.equal(properName('   '), '');
});

test('chance keeps the gender and gives a beard only to a man', () => {
  const rolls = (gender) => Array.from({ length: 50 }, (_, i) => randomLook(gender, () => i / 50));
  for (const gender of GENDERS) assert.ok(rolls(gender).every((look) => look.gender === gender));
  assert.ok(rolls('woman').every(({ beard }) => beard === 'none'));
  assert.ok(rolls('man').some(({ beard }) => beard !== 'none'));
});
