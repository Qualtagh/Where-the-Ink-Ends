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
import { scatterGround } from './ground.js';

const FIELD_AREA = WORLD_WIDTH * WORLD_HEIGHT;
const TERRAIN_MARK_COUNT = Math.round(FIELD_AREA / 9);
const PLANT_COUNT = Math.round(FIELD_AREA / 32);
const TREE_COUNT = Math.round(FIELD_AREA / 64);
const TREE_GAP = 2.6;
const FOLIAGE_SIZE_MIN = 0.7;
const FOLIAGE_SIZE_SPAN = 0.62;
const FOLIAGE_TURN = Math.PI * 1.1;
const TREE_SIZE_MIN = 0.8;
const TREE_SIZE_SPAN = 0.4;
const TREE_TURN = Math.PI / 8;
const BRICK_PACK = 0.84;
const BUILDING_RIGHT_INSET = 8.6;
const BUILDING_DEPTH_STEPS = 4;
const BUILDING_HALF_HEIGHT_STEPS = 3;
const KEY_AHEAD_OF_DOOR = 2.8;
const KEY_ABOVE_DOOR = 2.7;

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
    actor(heroId, GLYPH.HERO, fieldX(0.1), fieldY(0.506), FACTION.PLAYER, HERO_HP, GLYPH.SLASH, STRATEGY.STEADY, 0),
    actor('allyScout', GLYPH.ALLY_SCOUT, fieldX(0.066), fieldY(0.433), FACTION.PLAYER, ALLY_HP, null, STRATEGY.FOLLOW, 0),
    actor('allyGuard', GLYPH.ALLY_GUARD, fieldX(0.069), fieldY(0.578), FACTION.PLAYER, ALLY_HP, null, STRATEGY.PATROL, 1),
    actor('enemyGrunt', GLYPH.ENEMY_GRUNT, fieldX(0.512), fieldY(0.311), FACTION.ENEMY, ENEMY_HP, GLYPH.SPEAR),
    actor('enemyBrute', GLYPH.ENEMY_BRUTE, fieldX(0.588), fieldY(0.628), FACTION.ENEMY, ENEMY_HP, GLYPH.BOMB),
    actor('enemySpitter', GLYPH.ENEMY_SPITTER, fieldX(0.459), fieldY(0.733), FACTION.ENEMY, ENEMY_HP, GLYPH.BEAM),
    item('slashPickup', GLYPH.SLASH, fieldX(0.197), fieldY(0.478)),
    item('bombPickup', GLYPH.BOMB, fieldX(0.253), fieldY(0.356)),
    item('spearPickup', GLYPH.SPEAR, fieldX(0.263), fieldY(0.65)),
    item('beamPickup', GLYPH.BEAM, fieldX(0.331), fieldY(0.511)),
    item('waterPickup', GLYPH.WATER, fieldX(0.381), fieldY(0.417)),
    item('firePatch', GLYPH.FIRE, fieldX(0.356), fieldY(0.7)),
    item('key', GLYPH.KEY, building.door.x - KEY_AHEAD_OF_DOOR, building.door.y - KEY_ABOVE_DOOR),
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
  const frontX = WORLD_WIDTH - BUILDING_RIGHT_INSET;
  const doorY = WORLD_HEIGHT * 0.5;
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
  addPatch(marks, GLYPH.FLAMMABLE, fieldX(0.347), fieldY(0.711), 5, 'burn');
  addPatch(marks, GLYPH.WET, fieldX(0.388), fieldY(0.4), 4, 'wet');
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

function fieldX(fraction) {
  return WORLD_WIDTH * fraction;
}

function fieldY(fraction) {
  return WORLD_HEIGHT * fraction;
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
  return pickGlyph(i, (entry) => entry.tree && !entry.solid);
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
