import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND } from '../src/shared/commands.js';
import { FACTION, ORDER, QUEST, STATUS } from '../src/shared/constants.js';
import { applyCombat, WATER_COOLDOWN } from '../src/shared/combat.js';
import { GLYPH, glyphById } from '../src/shared/glyphs.js';
import { blocked } from '../src/shared/terrain.js';

test('a water stream grows a young tree', () => {
  const tree = youngTree(6.2, 5);
  const world = wateredArena(tree);
  const before = tree.size;
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.ok(tree.size > before);
});

test('a watered young tree stops at its max size', () => {
  const tree = youngTree(6.2, 5);
  const world = wateredArena(tree);
  waterUntilGrown(world, tree);
  assert.equal(tree.size, tree.maxSize);
  waterUntilGrown(world, tree);
  assert.equal(tree.size, tree.maxSize);
});

test('a fully watered young tree becomes a solid obstacle', () => {
  const tree = youngTree(6.2, 5);
  const world = wateredArena(tree);
  waterUntilGrown(world, tree);
  assert.equal(glyphById(tree.glyphId)?.solid, true);
  assert.equal(blocked(world, tree.x, tree.y, 0.3), true);
});

test('a watered flower stays small', () => {
  const flower = {
    id: 'tulip',
    glyphId: GLYPH.TULIP,
    x: 6.2,
    y: 5,
    size: glyphById(GLYPH.TULIP).size,
    maxSize: glyphById(GLYPH.TULIP).maxSize,
  };
  const world = wateredArena(flower);
  waterUntilGrown(world, flower);
  assert.equal(flower.glyphId, GLYPH.TULIP);
  assert.ok(flower.size <= flower.maxSize);
  assert.ok(flower.size < glyphById(GLYPH.HERO).size);
});

test('a watered bush grows without becoming a large obstacle tree', () => {
  const bush = {
    id: 'bush',
    glyphId: GLYPH.BUSH,
    x: 6.2,
    y: 5,
    size: glyphById(GLYPH.BUSH).size,
    maxSize: glyphById(GLYPH.BUSH).maxSize,
  };
  const world = wateredArena(bush);
  const before = bush.size;
  waterUntilGrown(world, bush);
  assert.ok(bush.size > before);
  assert.equal(bush.glyphId, GLYPH.BUSH);
  assert.equal(glyphById(bush.glyphId)?.solid, false);
  assert.ok(bush.size < glyphById(GLYPH.TREE_LARGE).size);
  assert.equal(blocked(world, bush.x, bush.y, 0.3), false);
});

test('a watered large tree stays a solid obstacle', () => {
  const tree = {
    id: 'timber',
    glyphId: GLYPH.TREE_LARGE,
    x: 6.2,
    y: 5,
    size: glyphById(GLYPH.TREE_LARGE).size,
    maxSize: glyphById(GLYPH.TREE_LARGE).maxSize,
  };
  const world = wateredArena(tree);
  waterUntilGrown(world, tree);
  assert.equal(tree.glyphId, GLYPH.TREE_LARGE);
  assert.equal(glyphById(tree.glyphId)?.solid, true);
  assert.equal(blocked(world, tree.x, tree.y, 0.3), true);
});

function youngTree(x, y) {
  return {
    id: 'young',
    glyphId: GLYPH.TREE,
    x,
    y,
    size: glyphById(GLYPH.TREE).size,
    maxSize: glyphById(GLYPH.TREE).maxSize,
  };
}

function wateredArena(mark) {
  const world = {
    width: 32,
    height: 18,
    terrain: [mark],
    entities: [actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SPEAR)],
    selectedId: 'hero',
    heroId: 'hero',
    kills: 0,
    quest: QUEST.TAKE_KEY,
    aim: 0,
    projectiles: [],
    strokes: [],
  };
  return world;
}

function waterUntilGrown(world, mark) {
  for (let i = 0; i < 24; i += 1) {
    applyCombat(world, WATER_COOLDOWN, [{ type: COMMAND.FIRE }]);
    if (mark.size >= mark.maxSize) return;
  }
}

function actor(id, glyphId, x, y, faction, hp, heldGlyphId) {
  return {
    id,
    glyphId,
    x,
    y,
    facing: 0,
    faction,
    hp,
    status: STATUS.NONE,
    heldGlyphId,
    order: ORDER.FOLLOW,
    orderX: x,
    orderY: y,
    orderTargetId: null,
  };
}
