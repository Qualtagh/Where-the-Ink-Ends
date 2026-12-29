import assert from 'node:assert/strict';
import test from 'node:test';
import { GLYPH } from '../src/shared/glyphs.js';
import { layoutBeam, layoutPulse, PULSE_DASH, PULSE_GAP } from '../src/shared/beam.js';

test('horizontal beam uses the horizontal stroke', () => {
  const placed = layoutBeam({ x: 2, y: 3 }, 0, 4);
  const core = placed.filter((glyph) => !glyph.fringe);
  assert.ok(core.length > 0);
  assert.ok(core.every((glyph) => glyph.glyphId === GLYPH.BEAM_H));
});

test('vertical beam uses the vertical stroke', () => {
  const placed = layoutBeam({ x: 1, y: 1 }, Math.PI / 2, 4);
  const core = placed.filter((glyph) => !glyph.fringe);
  assert.ok(core.length > 0);
  assert.ok(core.every((glyph) => glyph.glyphId === GLYPH.BEAM_V));
});

test('a down-right diagonal uses the backslash stroke', () => {
  const placed = layoutBeam({ x: 1, y: 1 }, Math.PI / 4, 4);
  const core = placed.filter((glyph) => !glyph.fringe);
  assert.ok(core.length > 0);
  assert.ok(core.every((glyph) => glyph.glyphId === GLYPH.BEAM_D2));
});

test('a down-left diagonal uses the slash stroke', () => {
  const placed = layoutBeam({ x: 1, y: 1 }, (3 * Math.PI) / 4, 4);
  const core = placed.filter((glyph) => !glyph.fringe);
  assert.ok(core.length > 0);
  assert.ok(core.every((glyph) => glyph.glyphId === GLYPH.BEAM_D1));
});

test('beam strokes keep their native ASCII orientation', () => {
  const angles = [0, Math.PI / 8, Math.PI / 4, (10 * Math.PI) / 180];
  for (const angle of angles) {
    const placed = layoutBeam({ x: 0, y: 0 }, angle, 4);
    assert.ok(placed.every((glyph) => glyph.rotation === 0));
  }
});

test('nearby angles keep a similar stroke mix', () => {
  const origin = { x: 0, y: 0 };
  const step = (2 * Math.PI) / 180;
  const left = coreIds(layoutBeam(origin, (21 * Math.PI) / 180, 6));
  const right = coreIds(layoutBeam(origin, (21 * Math.PI) / 180 + step, 6));
  assert.ok(mixDistance(left, right) <= 0.35);
});

test('a halfway angle mixes the two neighbouring strokes', () => {
  const placed = layoutBeam({ x: 0, y: 0 }, Math.PI / 8, 6);
  const ids = new Set(coreIds(placed));
  assert.ok(ids.has(GLYPH.BEAM_H));
  assert.ok(ids.has(GLYPH.BEAM_D2));
});

test('a near-family angle stays on that stroke', () => {
  const placed = layoutBeam({ x: 0, y: 0 }, (8 * Math.PI) / 180, 6);
  const core = placed.filter((glyph) => !glyph.fringe);
  assert.ok(core.every((glyph) => glyph.glyphId === GLYPH.BEAM_H));
});

test('a mixed angle is at least as densely sampled as a family angle', () => {
  const family = coreCount(Math.PI / 4, 6);
  const mixed = coreCount(Math.PI / 8, 6);
  assert.ok(mixed >= family);
});

test('an off-family angle is denser than a family-aligned beam', () => {
  const family = coreCount(0, 6);
  const offFamily = coreCount((14 * Math.PI) / 180, 6);
  assert.ok(offFamily > family);
});

test('nearby angles keep a similar sample density', () => {
  const left = coreCount((21 * Math.PI) / 180, 6);
  const right = coreCount((23 * Math.PI) / 180, 6);
  assert.ok(Math.abs(left - right) <= 3);
});

test('fringe glyphs sit off the core', () => {
  const origin = { x: 1, y: 2 };
  const angle = 0.4;
  const placed = layoutBeam(origin, angle, 5);
  const fringe = placed.filter((glyph) => glyph.fringe);
  assert.ok(fringe.length > 0);
  const perpX = -Math.sin(angle);
  const perpY = Math.cos(angle);
  for (const glyph of fringe) {
    const offset = Math.abs((glyph.x - origin.x) * perpX + (glyph.y - origin.y) * perpY);
    assert.ok(offset > 0.05);
  }
});

test('beam samples advance along the angle', () => {
  const angle = 0.7;
  const placed = layoutBeam({ x: 0, y: 0 }, angle, 5);
  const core = placed.filter((glyph) => !glyph.fringe);
  assert.ok(core.length > 1);
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  for (let i = 1; i < core.length; i += 1) {
    const dx = core[i].x - core[i - 1].x;
    const dy = core[i].y - core[i - 1].y;
    assert.ok(dx * dirX + dy * dirY > 0);
  }
});

test('a pulse beam leaves gaps between dashes', () => {
  const angle = 0;
  const length = 8;
  const placed = layoutPulse({ x: 0, y: 0 }, angle, length);
  const core = placed.filter((glyph) => !glyph.fringe);
  assert.ok(core.length > 1);
  const gapAt = PULSE_DASH + PULSE_GAP * 0.5;
  const nearGap = core.some((glyph) => Math.abs(glyph.x - gapAt) < PULSE_GAP * 0.35);
  assert.equal(nearGap, false);
  assert.ok(core.some((glyph) => glyph.x < PULSE_DASH));
  assert.ok(core.some((glyph) => glyph.x >= PULSE_DASH + PULSE_GAP - 1e-9));
});

test('a pulse beam uses the same stroke glyphs as the continuous beam', () => {
  const angle = Math.PI / 8;
  const beam = new Set(coreIds(layoutBeam({ x: 0, y: 0 }, angle, 6)));
  const pulse = new Set(coreIds(layoutPulse({ x: 0, y: 0 }, angle, 6)));
  assert.deepEqual([...pulse].sort(), [...beam].sort());
});

test('pulse strokes keep their native ASCII orientation', () => {
  const placed = layoutPulse({ x: 0, y: 0 }, Math.PI / 8, 6);
  assert.ok(placed.length > 0);
  assert.ok(placed.every((glyph) => glyph.rotation === 0));
});

function coreIds(placed) {
  return placed.filter((glyph) => !glyph.fringe).map((glyph) => glyph.glyphId);
}

function coreCount(angle, length) {
  return layoutBeam({ x: 0, y: 0 }, angle, length).filter((glyph) => !glyph.fringe).length;
}

function mixDistance(left, right) {
  const keys = new Set([...left, ...right]);
  let distance = 0;
  for (const key of keys) {
    const leftShare = left.filter((id) => id === key).length / left.length;
    const rightShare = right.filter((id) => id === key).length / right.length;
    distance += Math.abs(leftShare - rightShare);
  }
  return distance;
}
