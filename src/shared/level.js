import {
  ALLY_HP,
  ENEMY_HP,
  FACTION,
  HERO_HP,
  ORDER,
  QUEST,
  STATUS,
  STRATEGY,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants.js';
import { GLYPH, glyphById, glyphs } from './glyphs.js';

const TERRAIN_MARK_COUNT = 64;
const PLANT_COUNT = 18;
const TREE_COUNT = 9;
const TREE_GAP = 2.6;
const FOLIAGE_SIZE_MIN = 0.7;
const FOLIAGE_SIZE_SPAN = 0.62;
const FOLIAGE_TURN = Math.PI * 1.1;
const TREE_SIZE_MIN = 0.8;
const TREE_SIZE_SPAN = 0.4;
const TREE_TURN = Math.PI * 0.5;
const GROUND_PATCH_COUNT = 16;
const GROUND_PATCH_RX_MIN = 3.4;
const GROUND_PATCH_RX_SPAN = 4.2;
const GROUND_PATCH_RY_MIN = 2.6;
const GROUND_PATCH_RY_SPAN = 3.4;
const BRICK_PACK = 0.84;
const BUILDING_FRONT_X = 23.4;
const BUILDING_DOOR_Y = 9;
const BUILDING_DEPTH_STEPS = 4;
const BUILDING_HALF_HEIGHT_STEPS = 3;

export function brickDrawnSize() {
  return glyphById(GLYPH.BRICK).size;
}

export function brickStep() {
  return brickDrawnSize() * BRICK_PACK;
}

export function createLevel() {
  const heroId = 'hero';
  const building = packedBuilding();
  const entities = [
    actor(heroId, GLYPH.HERO, 3.2, 9.1, FACTION.PLAYER, HERO_HP, GLYPH.SLASH, STRATEGY.STEADY, 0),
    actor('allyScout', GLYPH.ALLY_SCOUT, 2.1, 7.8, FACTION.PLAYER, ALLY_HP, null, STRATEGY.FOLLOW, 0),
    actor('allyGuard', GLYPH.ALLY_GUARD, 2.2, 10.4, FACTION.PLAYER, ALLY_HP, null, STRATEGY.PATROL, 1),
    actor('enemyGrunt', GLYPH.ENEMY_GRUNT, 16.4, 5.6, FACTION.ENEMY, ENEMY_HP, GLYPH.SPEAR),
    actor('enemyBrute', GLYPH.ENEMY_BRUTE, 18.8, 11.3, FACTION.ENEMY, ENEMY_HP, GLYPH.BOMB),
    actor('enemySpitter', GLYPH.ENEMY_SPITTER, 14.7, 13.2, FACTION.ENEMY, ENEMY_HP, GLYPH.BEAM),
    item('slashPickup', GLYPH.SLASH, 6.3, 8.6),
    item('bombPickup', GLYPH.BOMB, 8.1, 6.4),
    item('spearPickup', GLYPH.SPEAR, 8.4, 11.7),
    item('beamPickup', GLYPH.BEAM, 10.6, 9.2),
    item('waterPickup', GLYPH.WATER, 12.2, 7.5),
    item('firePatch', GLYPH.FIRE, 11.4, 12.6),
    item('key', GLYPH.KEY, 20.6, 6.3),
    ...building.bricks,
    building.door,
    building.lock,
    item('extract', GLYPH.EXTRACT, building.extractX, building.extractY),
  ];

  return {
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    terrain: scatterTerrain(building.bounds),
    ground: scatterGround(),
    entities,
    heroId,
    quest: QUEST.TAKE_KEY,
  };
}

function packedBuilding() {
  const step = brickStep();
  const doorSize = glyphById(GLYPH.DOOR).size;
  const jamb = doorSize * 0.5 + brickDrawnSize() * 0.5;
  const frontX = BUILDING_FRONT_X;
  const doorY = BUILDING_DOOR_Y;
  const backX = frontX + BUILDING_DEPTH_STEPS * step;
  const topY = doorY - BUILDING_HALF_HEIGHT_STEPS * step;
  const botY = doorY + BUILDING_HALF_HEIGHT_STEPS * step;
  const bricks = [];
  let brickIndex = 0;

  const addBrick = (x, y) => {
    bricks.push(building(`brick${brickIndex}`, GLYPH.BRICK, x, y));
    brickIndex += 1;
  };

  addBrick(frontX, topY);
  addBrick(frontX, botY);
  addBrick(frontX, doorY - jamb);
  addBrick(frontX, doorY + jamb);
  for (let y = doorY - jamb - step; y > topY + step * 0.5; y -= step) {
    addBrick(frontX, y);
  }
  for (let y = doorY + jamb + step; y < botY - step * 0.5; y += step) {
    addBrick(frontX, y);
  }
  for (let x = frontX + step; x <= backX + 1e-6; x += step) {
    addBrick(x, topY);
    addBrick(x, botY);
  }
  for (let y = topY + step; y <= botY - step + 1e-6; y += step) {
    addBrick(backX, y);
  }

  return {
    bricks,
    door: building('door', GLYPH.DOOR, frontX, doorY),
    lock: building('lock', GLYPH.LOCK, frontX, doorY),
    extractX: frontX + BUILDING_DEPTH_STEPS * 0.5 * step,
    extractY: doorY,
    bounds: {
      left: frontX - brickDrawnSize(),
      right: backX + brickDrawnSize(),
      top: topY - brickDrawnSize(),
      bottom: botY + brickDrawnSize(),
    },
  };
}

function scatterGround() {
  const patches = [];
  for (let i = 0; i < GROUND_PATCH_COUNT; i += 1) {
    patches.push({
      id: `ground${i}`,
      x: hash(i * 3 + 401) * WORLD_WIDTH,
      y: hash(i * 3 + 402) * WORLD_HEIGHT,
      rx: GROUND_PATCH_RX_MIN + hash(i * 3 + 403) * GROUND_PATCH_RX_SPAN,
      ry: GROUND_PATCH_RY_MIN + hash(i * 5 + 419) * GROUND_PATCH_RY_SPAN,
      tone: hash(i + 443),
    });
  }
  return patches;
}

function scatterTerrain(buildingBounds) {
  const marks = [];
  for (let i = 0; i < TERRAIN_MARK_COUNT; i += 1) {
    const x = 0.7 + hash(i * 2) * (WORLD_WIDTH - 1.4);
    const y = 0.7 + hash(i * 2 + 1) * (WORLD_HEIGHT - 1.4);
    if (insideBounds(x, y, buildingBounds)) continue;
    marks.push(terrainMark(`terrain${i}`, terrainGlyph(i), x, y, i));
  }
  scatterCatalog(marks, buildingBounds, PLANT_COUNT, 'plant', 601, plantGlyph);
  scatterTrees(marks, buildingBounds);
  addPatch(marks, GLYPH.FLAMMABLE, 11.1, 12.8, 5, 'burn');
  addPatch(marks, GLYPH.WET, 12.4, 7.2, 4, 'wet');
  return marks;
}

function scatterCatalog(marks, buildingBounds, count, prefix, seed, chooseGlyph) {
  for (let i = 0; i < count; i += 1) {
    const x = 0.8 + hash(i * 3 + seed) * (WORLD_WIDTH - 1.6);
    const y = 0.8 + hash(i * 3 + seed + 1) * (WORLD_HEIGHT - 1.6);
    if (insideBounds(x, y, buildingBounds)) continue;
    marks.push(terrainMark(`${prefix}${i}`, chooseGlyph(i + seed), x, y, seed + i));
  }
}

function scatterTrees(marks, buildingBounds) {
  let placed = 0;
  for (let i = 0; placed < TREE_COUNT && i < TREE_COUNT * 5; i += 1) {
    const x = 1.2 + hash(i * 3 + 701) * (WORLD_WIDTH - 2.4);
    const y = 1.2 + hash(i * 3 + 702) * (WORLD_HEIGHT - 2.4);
    if (insideBounds(x, y, buildingBounds)) continue;
    if (tooCloseToTree(marks, x, y)) continue;
    marks.push(terrainMark(`tree${placed}`, treeGlyph(i), x, y, 800 + i));
    placed += 1;
  }
}

function tooCloseToTree(marks, x, y) {
  return marks.some((mark) => (
    glyphById(mark.glyphId)?.tree
    && Math.hypot(mark.x - x, mark.y - y) < TREE_GAP
  ));
}

function addPatch(marks, glyphId, cx, cy, count, prefix) {
  for (let i = 0; i < count; i += 1) {
    marks.push({
      id: `${prefix}${i}`,
      glyphId,
      x: cx + (hash(i + 17) - 0.5) * 1.5,
      y: cy + (hash(i + 41) - 0.5) * 1.1,
    });
  }
}

function insideBounds(x, y, bounds) {
  return x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom;
}

function terrainMark(id, glyphId, x, y, seed) {
  const mark = { id, glyphId, x, y };
  const glyph = glyphById(glyphId);
  if (!glyph?.foliage) return mark;
  const sizeMin = glyph.tree ? TREE_SIZE_MIN : FOLIAGE_SIZE_MIN;
  const sizeSpan = glyph.tree ? TREE_SIZE_SPAN : FOLIAGE_SIZE_SPAN;
  const turn = glyph.tree ? TREE_TURN : FOLIAGE_TURN;
  mark.size = glyph.size * (sizeMin + hash(seed + 211) * sizeSpan);
  mark.rotation = (hash(seed + 307) - 0.5) * turn;
  return mark;
}

function terrainGlyph(i) {
  const roll = hash(i + 97);
  if (roll < 0.28) return GLYPH.GROUND;
  if (roll < 0.46) return GLYPH.GRASS;
  if (roll < 0.84) return plantGlyph(i);
  if (roll < 0.92) return GLYPH.FLAMMABLE;
  return GLYPH.WET;
}

function plantGlyph(i) {
  return pickGlyph(i, (entry) => entry.foliage && !entry.tree);
}

function treeGlyph(i) {
  return pickGlyph(i, (entry) => entry.tree);
}

function pickGlyph(i, match) {
  const ids = glyphs.filter(match);
  return ids[Math.floor(hash(i + 53) * ids.length)].id;
}

function hash(n) {
  const value = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function actor(id, glyphId, x, y, faction, hp, heldGlyphId, strategy, slot) {
  return {
    id,
    glyphId,
    x,
    y,
    facing: 0,
    stride: Math.PI,
    faction,
    hp,
    status: STATUS.NONE,
    heldGlyphId,
    order: ORDER.FOLLOW,
    orderX: x,
    orderY: y,
    orderTargetId: null,
    strategy: strategy ?? STRATEGY.STEADY,
    slot: slot ?? 0,
    phase: 0,
    homeX: x,
    homeY: y,
  };
}

function item(id, glyphId, x, y) {
  return {
    id,
    glyphId,
    x,
    y,
    facing: 0,
    faction: FACTION.NEUTRAL,
    hp: 1,
    status: STATUS.NONE,
    heldGlyphId: null,
    order: ORDER.FOLLOW,
    orderX: x,
    orderY: y,
    orderTargetId: null,
  };
}

function building(id, glyphId, x, y) {
  return item(id, glyphId, x, y);
}
