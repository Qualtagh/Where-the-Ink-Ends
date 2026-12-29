import assert from 'node:assert/strict';
import test from 'node:test';
import { FACTION, STATUS } from '../src/shared/constants.js';
import { GLYPH } from '../src/shared/glyphs.js';
import { applyTerrain, blocked, terrainAt } from '../src/shared/terrain.js';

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

test('flammable mark near fire becomes fire or ash over ticks', () => {
  const grass = { id: 'grass', glyphId: GLYPH.GRASS, x: 2.25, y: 2 };
  const world = {
    terrain: [
      { id: 'fire', glyphId: GLYPH.FIRE, x: 2, y: 2 },
      grass,
    ],
    entities: [],
  };
  for (let i = 0; i < 30; i += 1) applyTerrain(world, 0.1);
  assert.ok(grass.glyphId === GLYPH.FIRE || grass.glyphId === GLYPH.ASH);
});

test('burnt flammable foliage leaves ash residue', () => {
  const herb = { id: 'herb', glyphId: GLYPH.FOLIAGE, x: 2.2, y: 2 };
  const world = {
    terrain: [
      { id: 'fire', glyphId: GLYPH.FIRE, x: 2, y: 2 },
      herb,
    ],
    entities: [],
  };
  for (let i = 0; i < 40; i += 1) applyTerrain(world, 0.1);
  assert.equal(herb.glyphId, GLYPH.ASH);
});

test('water removes a fire mark', () => {
  const fire = { id: 'fire', glyphId: GLYPH.FIRE, x: 3, y: 3 };
  const world = {
    terrain: [
      fire,
      { id: 'wet', glyphId: GLYPH.WET, x: 3.2, y: 3 },
    ],
    entities: [],
  };
  applyTerrain(world, 0.1);
  assert.notEqual(fire.glyphId, GLYPH.FIRE);
});

test('distant flammable does not ignite', () => {
  const grass = { id: 'grass', glyphId: GLYPH.GRASS, x: 20, y: 12 };
  const world = {
    terrain: [
      { id: 'fire', glyphId: GLYPH.FIRE, x: 2, y: 2 },
      grass,
    ],
    entities: [],
  };
  for (let i = 0; i < 10; i += 1) applyTerrain(world, 0.1);
  assert.equal(grass.glyphId, GLYPH.GRASS);
});

test('a wet actor beside fire stays wet', () => {
  const actor = {
    id: 'hero',
    glyphId: GLYPH.HERO,
    x: 3,
    y: 3,
    faction: FACTION.PLAYER,
    hp: 5,
    status: STATUS.WET,
  };
  const world = {
    terrain: [{ id: 'fire', glyphId: GLYPH.FIRE, x: 3.2, y: 3 }],
    entities: [actor],
  };
  applyTerrain(world, 0.1);
  assert.equal(actor.status, STATUS.WET);
});

test('blocked is true when overlapping a solid brick', () => {
  const world = {
    entities: [{ id: 'brick', glyphId: GLYPH.BRICK, x: 5, y: 5 }],
  };
  assert.equal(blocked(world, 5.1, 5, 0.2), true);
});

test('blocked is false when far from solids', () => {
  const world = {
    entities: [{ id: 'brick', glyphId: GLYPH.BRICK, x: 5, y: 5 }],
  };
  assert.equal(blocked(world, 18, 12, 0.2), false);
});

test('blocked is false for an open door', () => {
  const world = {
    entities: [{ id: 'door', glyphId: GLYPH.DOOR_OPEN, x: 6, y: 4 }],
  };
  assert.equal(blocked(world, 6, 4, 0.2), false);
});
