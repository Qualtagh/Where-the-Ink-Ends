import assert from 'node:assert/strict';
import test from 'node:test';
import { layoutWater, waterRibbon, waterStreams } from '../src/client/water.js';
import { FACTION, STATUS, VERB } from '../src/shared/constants.js';
import { GLYPH } from '../src/shared/glyphs.js';

test('water samples advance along the aim', () => {
  const angle = 0.7;
  const placed = layoutWater({ x: 0, y: 0 }, angle, 5, 0);
  const waves = placed.filter((glyph) => glyph.glyphId === GLYPH.WATER_WAVE && !glyph.fringe);
  assert.ok(waves.length > 1);
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  for (let i = 1; i < waves.length; i += 1) {
    const dx = waves[i].x - waves[i - 1].x;
    const dy = waves[i].y - waves[i - 1].y;
    assert.ok(dx * dirX + dy * dirY > 0);
  }
});

test('water waves sit off a rigid aim line', () => {
  const origin = { x: 1, y: 2 };
  const angle = 0.4;
  const placed = layoutWater(origin, angle, 5, 0.3);
  const waves = placed.filter((glyph) => glyph.glyphId === GLYPH.WATER_WAVE && !glyph.fringe);
  const perpX = -Math.sin(angle);
  const perpY = Math.cos(angle);
  const offsets = waves.map((glyph) => (
    (glyph.x - origin.x) * perpX + (glyph.y - origin.y) * perpY
  ));
  assert.ok(offsets.some((offset) => Math.abs(offset) > 0.04));
  assert.ok(Math.max(...offsets) - Math.min(...offsets) > 0.05);
});

test('later time moves droplets along the stream', () => {
  const origin = { x: 0, y: 0 };
  const angle = 0;
  const early = dropAlong(layoutWater(origin, angle, 5, 0));
  const later = dropAlong(layoutWater(origin, angle, 5, 0.08));
  assert.ok(early.length > 0);
  assert.ok(later.length > 0);
  assert.notEqual(later[0], early[0]);
});

test('a water ribbon bends instead of staying straight', () => {
  const origin = { x: 0, y: 0 };
  const points = waterRibbon(origin, 0, 5, 0.2);
  assert.ok(points.length > 2);
  assert.ok(points.some((point) => Math.abs(point.y - origin.y) > 0.03));
});

test('a water stroke becomes a stream along its angle', () => {
  const world = arena({
    strokes: [{
      kind: VERB.WATER,
      x: 3,
      y: 4,
      angle: 1.1,
      length: 4.5,
    }],
  });
  const streams = waterStreams(world);
  assert.equal(streams.length, 1);
  assert.equal(streams[0].x, 3);
  assert.equal(streams[0].y, 4);
  assert.equal(streams[0].angle, 1.1);
  assert.equal(streams[0].length, 4.5);
});

test('holding a trident after a shot draws a stream along world aim', () => {
  const world = arena({
    aim: 1.7,
    entities: [holder({ cooldown: 0.2 })],
  });
  const streams = waterStreams(world);
  assert.equal(streams.length, 1);
  assert.equal(streams[0].angle, 1.7);
  assert.equal(streams[0].x, 5);
  assert.equal(streams[0].y, 5);
});

test('holding a trident ends the stream at a nearby aim point', () => {
  const world = arena({
    aim: 0,
    aimX: 7,
    aimY: 5,
    entities: [holder({ cooldown: 0.2 })],
  });
  const streams = waterStreams(world);
  assert.equal(streams.length, 1);
  assert.equal(streams[0].length, 2);
});

test('holding a trident without a shot or cooldown draws no stream', () => {
  const world = arena({
    entities: [holder({ cooldown: 0 })],
  });
  assert.equal(waterStreams(world).length, 0);
});

test('a nearby water stroke is not doubled by the holder cooldown', () => {
  const world = arena({
    entities: [holder({ cooldown: 0.2 })],
    strokes: [{
      kind: VERB.WATER,
      x: 5,
      y: 5,
      angle: 0,
      length: 2,
    }],
  });
  assert.equal(waterStreams(world).length, 1);
});

function dropAlong(placed) {
  return placed
    .filter((glyph) => glyph.glyphId === GLYPH.WATER)
    .map((glyph) => glyph.x);
}

function holder(fields) {
  return {
    id: 'hero',
    glyphId: GLYPH.HERO,
    x: 5,
    y: 5,
    facing: 0,
    faction: FACTION.PLAYER,
    hp: 5,
    status: STATUS.NONE,
    heldGlyphId: GLYPH.SPEAR,
    cooldown: 0,
    ...fields,
  };
}

function arena(fields) {
  return {
    heroId: 'hero',
    aim: 0,
    entities: [],
    strokes: [],
    ...fields,
  };
}
