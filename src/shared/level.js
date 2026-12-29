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

export function createLevel() {
  const terrain = [];
  for (let y = 0; y < WORLD_HEIGHT; y += 1) {
    const row = [];
    for (let x = 0; x < WORLD_WIDTH; x += 1) {
      row.push(terrainGlyph(x, y));
    }
    terrain.push(row);
  }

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
    terrain,
    entities,
    heroId,
    quest: QUEST.TAKE_KEY,
  };
}

function terrainGlyph(x, y) {
  if (y === 3 || y === 14) return GLYPH.FLAMMABLE;
  if ((x + y) % 7 === 0) return GLYPH.GRASS;
  return GLYPH.GROUND;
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
