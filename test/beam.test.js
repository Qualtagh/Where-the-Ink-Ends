import assert from 'node:assert/strict';
import test from 'node:test';
import { GLYPH } from '../src/shared/glyphs.js';
import { layoutBeam } from '../src/shared/beam.js';

test('horizontal beam uses the horizontal stroke', () => {
  const placed = layoutBeam({ x: 2, y: 3 }, 0, 4);
  const core = placed.filter((glyph) => !glyph.fringe);
  assert.ok(core.length > 0);
  assert.ok(core.every((glyph) => glyph.glyphId === GLYPH.BEAM_H));
});

test('a diagonal beam uses a diagonal stroke', () => {
  const placed = layoutBeam({ x: 1, y: 1 }, Math.PI / 4, 4);
  const core = placed.filter((glyph) => !glyph.fringe);
  assert.ok(core.length > 0);
  assert.ok(core.every((glyph) => (
    glyph.glyphId === GLYPH.BEAM_D1 || glyph.glyphId === GLYPH.BEAM_D2
  )));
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
