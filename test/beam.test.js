import assert from 'node:assert/strict';
import test from 'node:test';
import { layoutBeam } from '../src/shared/beam.js';

test('horizontal beam faces along the shot', () => {
  const placed = layoutBeam({ x: 2, y: 3 }, 0, 4);
  const core = placed.filter((glyph) => !glyph.fringe);
  assert.ok(core.length > 0);
  assert.ok(core.every((glyph) => Math.abs(glyph.facing) < 1e-9));
});

test('a diagonal beam faces the shot angle', () => {
  const angle = Math.PI / 4;
  const placed = layoutBeam({ x: 1, y: 1 }, angle, 4);
  const core = placed.filter((glyph) => !glyph.fringe);
  assert.ok(core.length > 0);
  assert.ok(core.every((glyph) => Math.abs(glyph.facing - angle) < 1e-9));
});

test('a beam uses one stroke glyph', () => {
  const placed = layoutBeam({ x: 0, y: 0 }, 0.6, 4);
  const ids = new Set(placed.map((glyph) => glyph.glyphId));
  assert.equal(ids.size, 1);
});

test('nearby angles keep the same stroke glyph', () => {
  const origin = { x: 0, y: 0 };
  const step = (2 * Math.PI) / 180;
  const left = layoutBeam(origin, 0.4, 4).filter((glyph) => !glyph.fringe);
  const right = layoutBeam(origin, 0.4 + step, 4).filter((glyph) => !glyph.fringe);
  assert.equal(left[0].glyphId, right[0].glyphId);
});

test('nearby angles change facing continuously', () => {
  const origin = { x: 0, y: 0 };
  const step = (2 * Math.PI) / 180;
  const left = layoutBeam(origin, 0.4, 4).filter((glyph) => !glyph.fringe)[0];
  const right = layoutBeam(origin, 0.4 + step, 4).filter((glyph) => !glyph.fringe)[0];
  assert.ok(Math.abs((right.facing - left.facing) - step) < 1e-9);
});

test('nearby angles change rotation continuously', () => {
  const origin = { x: 0, y: 0 };
  const step = (2 * Math.PI) / 180;
  const left = layoutBeam(origin, 0.4, 4).filter((glyph) => !glyph.fringe)[0];
  const right = layoutBeam(origin, 0.4 + step, 4).filter((glyph) => !glyph.fringe)[0];
  assert.ok(Math.abs((right.rotation - left.rotation) - step) < 1e-9);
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
