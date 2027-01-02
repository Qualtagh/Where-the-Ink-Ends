import assert from 'node:assert/strict';
import test from 'node:test';
import { partsOf, portraitOf } from '../src/client/draw/figures.js';
import { BORDER } from '../src/shared/map.js';
import { REFUGE } from '../src/shared/refuge.js';

test('a villager is clean at home and dirty after the flight', () => {
  const atHome = { kind: 'sister', y: BORDER.top + 1 };
  const inCamp = { kind: 'sister', y: REFUGE.top + 1 };
  assert.notEqual(portraitOf(inCamp), portraitOf(atHome));
});

test('the portrait of a dirty person is the face of the figure', () => {
  const sister = { kind: 'sister', y: REFUGE.top + 1 };
  assert.ok(partsOf(sister).some(({ name }) => name === portraitOf(sister)));
});
