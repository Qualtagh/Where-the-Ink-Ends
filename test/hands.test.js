import assert from 'node:assert/strict';
import test from 'node:test';
import { LEFT, poseInHand, RIGHT, sideFacing } from '../src/client/draw/hands.js';

const UP = -Math.PI / 2;

test('aiming around straight up keeps the side, and aiming clearly aside changes it', () => {
  assert.equal(sideFacing(UP - 0.1, RIGHT), RIGHT);
  assert.equal(sideFacing(UP + 0.1, LEFT), LEFT);
  assert.equal(sideFacing(UP - 0.6, RIGHT), LEFT);
});

test('a weapon at rest never comes before the middle of the body', () => {
  for (let aim = -Math.PI; aim < Math.PI; aim += 0.1) {
    const side = sideFacing(aim, RIGHT);
    assert.ok(poseInHand(side, aim, -0.7, 0.3, false).x * side > 0.4);
  }
});
