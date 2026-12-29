import { ROLE, VERB } from './constants.js';

export const GLYPH = Object.freeze({
  HERO: 'hero',
  HERO_GROWN: 'heroGrown',
  ALLY_SCOUT: 'allyScout',
  ALLY_GUARD: 'allyGuard',
  ENEMY_GRUNT: 'enemyGrunt',
  ENEMY_BRUTE: 'enemyBrute',
  ENEMY_SPITTER: 'enemySpitter',
  SLASH: 'slash',
  BOMB: 'bomb',
  SPEAR: 'spear',
  BEAM: 'beam',
  FIRE: 'fire',
  WATER: 'water',
  BRICK: 'brick',
  DOOR: 'door',
  DOOR_OPEN: 'doorOpen',
  LOCK: 'lock',
  KEY: 'key',
  EXTRACT: 'extract',
  HEART: 'heart',
  HEART_EMPTY: 'heartEmpty',
  CORPSE: 'corpse',
  GROUND: 'ground',
  GRASS: 'grass',
  FLAMMABLE: 'flammable',
  WET: 'wet',
  ASH: 'ash',
  BEAM_H: 'beamH',
  BEAM_V: 'beamV',
  BEAM_D1: 'beamD1',
  BEAM_D2: 'beamD2',
});

export const glyphs = Object.freeze([
  glyph(GLYPH.HERO, '🙂', ROLE.ACTOR, VERB.NONE, 1.2, false, false),
  glyph(GLYPH.HERO_GROWN, '😎', ROLE.ACTOR, VERB.NONE, 1.3, false, false),
  glyph(GLYPH.ALLY_SCOUT, '😺', ROLE.ACTOR, VERB.NONE, 1.1, false, false),
  glyph(GLYPH.ALLY_GUARD, '🐶', ROLE.ACTOR, VERB.NONE, 1.1, false, false),
  glyph(GLYPH.ENEMY_GRUNT, '😠', ROLE.ACTOR, VERB.NONE, 1.1, false, false),
  glyph(GLYPH.ENEMY_BRUTE, '👹', ROLE.ACTOR, VERB.NONE, 1.25, false, false),
  glyph(GLYPH.ENEMY_SPITTER, '👿', ROLE.ACTOR, VERB.NONE, 1.1, false, false),
  glyph(GLYPH.SLASH, '🗡️', ROLE.WEAPON, VERB.SLASH, 1, false, false),
  glyph(GLYPH.BOMB, '💣', ROLE.WEAPON, VERB.BOMB, 1, true, false),
  glyph(GLYPH.SPEAR, '🔱', ROLE.WEAPON, VERB.SPEAR, 1, false, false),
  glyph(GLYPH.BEAM, '⚡', ROLE.WEAPON, VERB.BEAM, 1, false, false),
  glyph(GLYPH.FIRE, '🔥', ROLE.EFFECT, VERB.FIRE, 1, true, false),
  glyph(GLYPH.WATER, '💧', ROLE.EFFECT, VERB.WATER, 1, false, false),
  glyph(GLYPH.BRICK, '🧱', ROLE.BUILDING, VERB.NONE, 1, false, true),
  glyph(GLYPH.DOOR, '🚪', ROLE.DOOR, VERB.NONE, 1.1, true, true),
  glyph(GLYPH.DOOR_OPEN, '▢', ROLE.DOOR, VERB.NONE, 1.1, true, false),
  glyph(GLYPH.LOCK, '🔒', ROLE.LOCK, VERB.LOCK, 0.9, false, true),
  glyph(GLYPH.KEY, '🔑', ROLE.KEY, VERB.KEY, 0.9, false, false),
  glyph(GLYPH.EXTRACT, '🏁', ROLE.PICKUP, VERB.EXTRACT, 1.1, false, false),
  glyph(GLYPH.HEART, '❤️', ROLE.EFFECT, VERB.NONE, 0.7, false, false),
  glyph(GLYPH.HEART_EMPTY, '🖤', ROLE.EFFECT, VERB.NONE, 0.7, false, false),
  glyph(GLYPH.CORPSE, '💀', ROLE.CORPSE, VERB.NONE, 1, false, false),
  glyph(GLYPH.GROUND, '.', ROLE.TERRAIN, VERB.NONE, 0.7, false, false),
  glyph(GLYPH.GRASS, ',', ROLE.TERRAIN, VERB.NONE, 0.7, true, false),
  glyph(GLYPH.FLAMMABLE, '"', ROLE.TERRAIN, VERB.NONE, 0.7, true, false),
  glyph(GLYPH.WET, '~', ROLE.TERRAIN, VERB.WATER, 0.7, false, false),
  glyph(GLYPH.ASH, '%', ROLE.TERRAIN, VERB.NONE, 0.7, false, false),
  glyph(GLYPH.BEAM_H, '─', ROLE.EFFECT, VERB.BEAM, 1, false, false),
  glyph(GLYPH.BEAM_V, '│', ROLE.EFFECT, VERB.BEAM, 1, false, false),
  glyph(GLYPH.BEAM_D1, '╱', ROLE.EFFECT, VERB.BEAM, 1, false, false),
  glyph(GLYPH.BEAM_D2, '╲', ROLE.EFFECT, VERB.BEAM, 1, false, false),
]);

export function glyphById(id) {
  return glyphs.find((entry) => entry.id === id);
}

function glyph(id, character, role, verb, size, flammable, solid) {
  return Object.freeze({ id, character, role, verb, size, flammable, solid });
}
