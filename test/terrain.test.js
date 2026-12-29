import assert from 'node:assert/strict';
import test from 'node:test';
import { GLYPH } from '../src/shared/glyphs.js';
import { terrainAt } from '../src/shared/terrain.js';

test('terrainAt finds a nearby mark', () => {
  const mark = { id: 'near', glyphId: GLYPH.GRASS, x: 4.2, y: 3.1 };
  const world = { terrain: [mark] };
  assert.equal(terrainAt(world, 4.28, 3.16), mark);
});

test('terrainAt returns null when no mark is nearby', () => {
  const world = {
    terrain: [{ id: 'far', glyphId: GLYPH.GRASS, x: 4.2, y: 3.1 }],
  };
  assert.equal(terrainAt(world, 18, 12), null);
});
