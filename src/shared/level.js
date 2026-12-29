import {
  ALLY_HP,
  ENEMY_HP,
  FACTION,
  HERO_HP,
  ORDER,
  QUEST,
  STATUS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants.js';
import { GLYPH } from './glyphs.js';

const TERRAIN_MARK_COUNT = 64;

export function createLevel() {
  const heroId = 'hero';
  const entities = [
    actor(heroId, GLYPH.HERO, 3, 9, FACTION.PLAYER, HERO_HP, GLYPH.SLASH),
    actor('allyScout', GLYPH.ALLY_SCOUT, 2, 8, FACTION.PLAYER, ALLY_HP, null),
    actor('allyGuard', GLYPH.ALLY_GUARD, 2, 10, FACTION.PLAYER, ALLY_HP, null),
    actor('enemyGrunt', GLYPH.ENEMY_GRUNT, 18, 6, FACTION.ENEMY, ENEMY_HP, GLYPH.SPEAR),
    actor('enemyBrute', GLYPH.ENEMY_BRUTE, 20, 11, FACTION.ENEMY, ENEMY_HP, GLYPH.BOMB),
    actor('enemySpitter', GLYPH.ENEMY_SPITTER, 16, 13, FACTION.ENEMY, ENEMY_HP, GLYPH.BEAM),
    item('slashPickup', GLYPH.SLASH, 6, 9),
    item('bombPickup', GLYPH.BOMB, 8, 7),
    item('spearPickup', GLYPH.SPEAR, 8, 11),
    item('beamPickup', GLYPH.BEAM, 10, 9),
    item('waterPickup', GLYPH.WATER, 12, 8),
    item('key', GLYPH.KEY, 14, 4),
    building('brickA', GLYPH.BRICK, 24, 8),
    building('brickB', GLYPH.BRICK, 25, 8),
    building('brickC', GLYPH.BRICK, 26, 8),
    building('brickD', GLYPH.BRICK, 24, 9),
    building('door', GLYPH.DOOR, 25, 9),
    building('brickE', GLYPH.BRICK, 26, 9),
    building('brickF', GLYPH.BRICK, 24, 10),
    building('brickG', GLYPH.BRICK, 25, 10),
    building('brickH', GLYPH.BRICK, 26, 10),
    building('lock', GLYPH.LOCK, 25, 9),
    item('extract', GLYPH.EXTRACT, 28, 9),
  ];

  return {
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    terrain: scatterTerrain(),
    entities,
    heroId,
    quest: QUEST.TAKE_KEY,
  };
}

function scatterTerrain() {
  const marks = [];
  for (let i = 0; i < TERRAIN_MARK_COUNT; i += 1) {
    marks.push({
      id: `terrain${i}`,
      glyphId: terrainGlyph(i),
      x: 0.7 + hash(i * 2) * (WORLD_WIDTH - 1.4),
      y: 0.7 + hash(i * 2 + 1) * (WORLD_HEIGHT - 1.4),
    });
  }
  return marks;
}

function terrainGlyph(i) {
  const roll = hash(i + 97);
  if (roll < 0.48) return GLYPH.GROUND;
  if (roll < 0.8) return GLYPH.GRASS;
  if (roll < 0.93) return GLYPH.FLAMMABLE;
  return GLYPH.WET;
}

function hash(n) {
  const value = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return value - Math.floor(value);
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
