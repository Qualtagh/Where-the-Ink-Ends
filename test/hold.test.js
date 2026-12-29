import assert from 'node:assert/strict';
import test from 'node:test';
import { FACTION, ORDER, STATUS } from '../src/shared/constants.js';
import { GLYPH, glyphById } from '../src/shared/glyphs.js';
import { heldPose } from '../src/shared/hold.js';

// Measured from Noto Color Emoji: 🗡️ tip sits down-left of the handle.
const NATIVE_SWORD_TIP = (3 * Math.PI) / 4;

test('a held sword sits beyond the body along facing', () => {
  const hero = actor(GLYPH.HERO, 5, 5, 0, GLYPH.SLASH);
  const pose = heldPose(hero);
  const body = glyphById(GLYPH.HERO);
  const along = (pose.x - hero.x) * Math.cos(hero.facing) + (pose.y - hero.y) * Math.sin(hero.facing);
  assert.ok(along > body.size * 0.5);
});

test('a held sword sits beside the facing line', () => {
  const hero = actor(GLYPH.HERO, 5, 5, 0, GLYPH.SLASH);
  const pose = heldPose(hero);
  const side = -(pose.x - hero.x) * Math.sin(hero.facing) + (pose.y - hero.y) * Math.cos(hero.facing);
  assert.ok(Math.abs(side) > 0.12);
});

test('held sword blade leads the attack along facing', () => {
  for (const facing of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.65]) {
    const pose = heldPose(actor(GLYPH.HERO, 5, 5, facing, GLYPH.SLASH));
    const blade = wrapAngle(NATIVE_SWORD_TIP + pose.rotation);
    assert.ok(Math.abs(wrapAngle(blade - facing)) < 1e-9);
  }
});

test('a held bomb stays upright while sitting off the body', () => {
  const hero = actor(GLYPH.HERO, 4, 6, 0.7, GLYPH.BOMB);
  const pose = heldPose(hero);
  assert.equal(pose.rotation, 0);
  assert.ok(Math.hypot(pose.x - hero.x, pose.y - hero.y) > glyphById(GLYPH.HERO).size * 0.5);
});

test('a held spear sits beyond the body along facing', () => {
  const hero = actor(GLYPH.HERO, 5, 5, Math.PI / 2, GLYPH.SPEAR);
  const pose = heldPose(hero);
  const along = (pose.x - hero.x) * Math.cos(hero.facing) + (pose.y - hero.y) * Math.sin(hero.facing);
  assert.ok(along > glyphById(GLYPH.HERO).size * 0.5);
});

function actor(glyphId, x, y, facing, heldGlyphId) {
  return {
    id: 'hero',
    glyphId,
    x,
    y,
    facing,
    faction: FACTION.PLAYER,
    hp: 5,
    status: STATUS.NONE,
    heldGlyphId,
    order: ORDER.FOLLOW,
    orderX: x,
    orderY: y,
    orderTargetId: null,
  };
}

function wrapAngle(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}
