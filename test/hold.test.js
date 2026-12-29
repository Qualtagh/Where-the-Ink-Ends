import assert from 'node:assert/strict';
import test from 'node:test';
import { FACTION, ORDER, STATUS } from '../src/shared/constants.js';
import { GLYPH, glyphById } from '../src/shared/glyphs.js';
import { heldPose, slashPieces } from '../src/shared/hold.js';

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

test('a sword swing keeps the handle in place', () => {
  const hero = actor(GLYPH.HERO, 5, 5, 0.4, GLYPH.SLASH);
  const start = heldPose(hero, 0);
  const mid = heldPose(hero, 0.5);
  const end = heldPose(hero, 1);
  assert.equal(start.x, mid.x);
  assert.equal(start.y, mid.y);
  assert.equal(start.x, end.x);
  assert.equal(start.y, end.y);
});

test('a sword swing turns the blade across facing', () => {
  const facing = 0.4;
  const hero = actor(GLYPH.HERO, 5, 5, facing, GLYPH.SLASH);
  const start = bladeOf(heldPose(hero, 0));
  const end = bladeOf(heldPose(hero, 1));
  assert.ok(wrapAngle(start - facing) * wrapAngle(end - facing) < 0);
});

test('a swinging sword tip crosses from one side of facing to the other', () => {
  const hero = actor(GLYPH.HERO, 5, 5, 0.4, GLYPH.SLASH);
  const start = tipOf(heldPose(hero, 0));
  const end = tipOf(heldPose(hero, 1));
  assert.ok(sideOf(hero, start) * sideOf(hero, end) < 0);
});

test('a mid-swing sword blade lies along facing', () => {
  const facing = 0.4;
  const hero = actor(GLYPH.HERO, 5, 5, facing, GLYPH.SLASH);
  const blade = bladeOf(heldPose(hero, 0.5));
  assert.ok(Math.abs(wrapAngle(blade - facing)) < 1e-9);
});

test('a slash stroke draws one sword at the current swing', () => {
  const hero = actor(GLYPH.HERO, 5, 5, 0.3, GLYPH.SLASH);
  const stroke = { x: 5, y: 5, angle: 0.3, length: 1.35, glyphId: GLYPH.SLASH };
  const pieces = slashPieces(stroke, 0.25, hero);
  assert.equal(pieces.length, 1);
  const held = heldPose(hero, 0.25);
  assert.equal(pieces[0].x, held.x);
  assert.equal(pieces[0].y, held.y);
  assert.equal(pieces[0].rotation, held.rotation);
});

test('slash stroke handle stays put while the swing advances', () => {
  const stroke = { x: 0, y: 0, angle: 0.3, length: 1.35, glyphId: GLYPH.SLASH };
  const start = slashPieces(stroke, 0)[0];
  const end = slashPieces(stroke, 1)[0];
  assert.equal(start.x, end.x);
  assert.equal(start.y, end.y);
  assert.notEqual(start.rotation, end.rotation);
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

function bladeOf(pose) {
  return wrapAngle(NATIVE_SWORD_TIP + pose.rotation);
}

function tipOf(pose) {
  const blade = bladeOf(pose);
  return {
    x: pose.x + Math.cos(blade),
    y: pose.y + Math.sin(blade),
  };
}

function sideOf(hero, pose) {
  return -(pose.x - hero.x) * Math.sin(hero.facing) + (pose.y - hero.y) * Math.cos(hero.facing);
}

function wrapAngle(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}
