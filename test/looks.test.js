import assert from 'node:assert/strict';
import test from 'node:test';
import { hexToHsl, hslToHex } from '../src/client/art/colour.js';
import { HEAD_SHAPES } from '../src/client/art/head-shapes.js';
import { FACES, HAIRCUTS, properName, randomLook } from '../src/shared/looks.js';
import { readSave, writeSave } from '../src/shared/save.js';
import { createWorld } from '../src/shared/simulation.js';
import { openMap } from './field.js';

test('the name and look chosen at the start come back with the world', () => {
  const world = createWorld(openMap());
  const look = randomLook();
  Object.assign(world.hero, { name: 'Mara', look });
  const { hero } = readSave(writeSave(world), openMap());
  assert.equal(hero.name, 'Mara');
  assert.deepEqual(hero.look, look);
});

test('a hero from before looks could be chosen keeps the old name and look', () => {
  const world = createWorld(openMap());
  const { hero } = readSave(writeSave(world), openMap());
  assert.equal(hero.name, world.hero.name);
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

test('a mixed colour is the same after it is taken apart and mixed again', () => {
  for (const hex of ['#b8332a', '#17141a', '#f6efdc', '#3b6fc4', '#808080']) assert.equal(hslToHex(hexToHsl(hex)), hex);
});
