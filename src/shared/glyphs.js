import { ROLE, VERB } from './constants.js';

export const TREE_LEAN = Math.PI / 8;
export const PLANT_LEAN = Math.PI / 3;
export const MAX_SIZE_JITTER = 0.05;
export const PLANT_GROW_STEP = 0.18;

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
  PULSE: 'pulse',
  FIRE: 'fire',
  WATER: 'water',
  WATER_WAVE: 'waterWave',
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
  FOLIAGE: 'foliage',
  SPROUT: 'sprout',
  CLOVER: 'clover',
  LEAF: 'leaf',
  SHAMROCK: 'shamrock',
  FALLEN_LEAF: 'fallenLeaf',
  MAPLE_LEAF: 'mapleLeaf',
  TULIP: 'tulip',
  SUNFLOWER: 'sunflower',
  BLOSSOM: 'blossom',
  ROSE: 'rose',
  HIBISCUS: 'hibiscus',
  CHERRY_BLOSSOM: 'cherryBlossom',
  WHEAT: 'wheat',
  MUSHROOM: 'mushroom',
  CACTUS: 'cactus',
  BUSH: 'bush',
  SHRUB: 'shrub',
  TREE: 'tree',
  EVERGREEN: 'evergreen',
  PALM: 'palm',
  TREE_LARGE: 'treeLarge',
  EVERGREEN_LARGE: 'evergreenLarge',
  PALM_LARGE: 'palmLarge',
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
  glyph(GLYPH.SLASH, '🗡️', ROLE.WEAPON, VERB.SLASH, 0.92, false, false, {
    contour: true,
    aimTurn: Math.PI / 4,
    holdReach: 0.52,
    holdSide: 0.28,
  }),
  glyph(GLYPH.BOMB, '💣', ROLE.WEAPON, VERB.BOMB, 0.9, true, false, {
    contour: true,
    holdReach: 0.48,
    holdSide: 0.26,
  }),
  glyph(GLYPH.SPEAR, '🔱', ROLE.WEAPON, VERB.SPEAR, 0.92, false, false, {
    contour: true,
    aimTurn: Math.PI / 2,
    holdReach: 0.54,
    holdSide: 0.26,
  }),
  glyph(GLYPH.BEAM, '⚡', ROLE.WEAPON, VERB.BEAM, 0.9, false, false, {
    contour: true,
    aimTurn: Math.PI / 4,
    holdReach: 0.5,
    holdSide: 0.26,
  }),
  glyph(GLYPH.PULSE, '💫', ROLE.WEAPON, VERB.BEAM, 0.9, false, false, {
    contour: true,
    aimTurn: Math.PI / 4,
    holdReach: 0.5,
    holdSide: 0.26,
  }),
  glyph(GLYPH.FIRE, '🔥', ROLE.EFFECT, VERB.FIRE, 0.95, true, false),
  glyph(GLYPH.WATER, '💧', ROLE.EFFECT, VERB.WATER, 0.88, false, false, {
    contour: true,
    aimTurn: Math.PI / 2,
    holdReach: 0.46,
    holdSide: 0.24,
  }),
  glyph(GLYPH.WATER_WAVE, '~', ROLE.EFFECT, VERB.WATER, 0.98, false, false),
  glyph(GLYPH.BRICK, '🧱', ROLE.BUILDING, VERB.NONE, 1, false, true),
  glyph(GLYPH.DOOR, '🚪', ROLE.DOOR, VERB.NONE, 1.1, true, true),
  glyph(GLYPH.DOOR_OPEN, '▢', ROLE.DOOR, VERB.NONE, 1.1, true, false),
  glyph(GLYPH.LOCK, '🔒', ROLE.LOCK, VERB.LOCK, 0.9, false, true, { contour: true }),
  glyph(GLYPH.KEY, '🔑', ROLE.KEY, VERB.KEY, 0.82, false, false, { contour: true }),
  glyph(GLYPH.EXTRACT, '🏁', ROLE.PICKUP, VERB.EXTRACT, 1, false, false, { contour: true }),
  glyph(GLYPH.HEART, '❤️', ROLE.EFFECT, VERB.NONE, 0.7, false, false),
  glyph(GLYPH.HEART_EMPTY, '🖤', ROLE.EFFECT, VERB.NONE, 0.7, false, false),
  glyph(GLYPH.CORPSE, '💀', ROLE.CORPSE, VERB.NONE, 0.95, false, false, { contour: true }),
  glyph(GLYPH.GROUND, '.', ROLE.TERRAIN, VERB.NONE, 0.52, false, false),
  glyph(GLYPH.GRASS, ',', ROLE.TERRAIN, VERB.NONE, 0.52, true, false),
  glyph(GLYPH.FLAMMABLE, '"', ROLE.TERRAIN, VERB.NONE, 0.52, true, false),
  glyph(GLYPH.WET, '~', ROLE.TERRAIN, VERB.WATER, 0.52, false, false),
  glyph(GLYPH.ASH, '🪵', ROLE.TERRAIN, VERB.NONE, 0.62, false, false),
  glyph(GLYPH.FOLIAGE, '🌿', ROLE.TERRAIN, VERB.NONE, 0.44, true, false, { foliage: true, maxSize: 0.62 }),
  glyph(GLYPH.SPROUT, '🌱', ROLE.TERRAIN, VERB.NONE, 0.4, true, false, { foliage: true, maxSize: 0.56 }),
  glyph(GLYPH.CLOVER, '🍀', ROLE.TERRAIN, VERB.NONE, 0.4, true, false, { foliage: true, maxSize: 0.56 }),
  glyph(GLYPH.LEAF, '🍃', ROLE.TERRAIN, VERB.NONE, 0.38, true, false, { foliage: true, maxSize: 0.54 }),
  glyph(GLYPH.SHAMROCK, '☘️', ROLE.TERRAIN, VERB.NONE, 0.4, true, false, { foliage: true, maxSize: 0.56 }),
  glyph(GLYPH.FALLEN_LEAF, '🍂', ROLE.TERRAIN, VERB.NONE, 0.38, true, false, { foliage: true, maxSize: 0.54 }),
  glyph(GLYPH.MAPLE_LEAF, '🍁', ROLE.TERRAIN, VERB.NONE, 0.38, true, false, { foliage: true, maxSize: 0.54 }),
  glyph(GLYPH.TULIP, '🌷', ROLE.TERRAIN, VERB.NONE, 0.44, true, false, { foliage: true, maxSize: 0.62 }),
  glyph(GLYPH.SUNFLOWER, '🌻', ROLE.TERRAIN, VERB.NONE, 0.46, true, false, { foliage: true, maxSize: 0.64 }),
  glyph(GLYPH.BLOSSOM, '🌼', ROLE.TERRAIN, VERB.NONE, 0.42, true, false, { foliage: true, maxSize: 0.58 }),
  glyph(GLYPH.ROSE, '🌹', ROLE.TERRAIN, VERB.NONE, 0.42, true, false, { foliage: true, maxSize: 0.58 }),
  glyph(GLYPH.HIBISCUS, '🌺', ROLE.TERRAIN, VERB.NONE, 0.44, true, false, { foliage: true, maxSize: 0.62 }),
  glyph(GLYPH.CHERRY_BLOSSOM, '🌸', ROLE.TERRAIN, VERB.NONE, 0.42, true, false, { foliage: true, maxSize: 0.58 }),
  glyph(GLYPH.WHEAT, '🌾', ROLE.TERRAIN, VERB.NONE, 0.44, true, false, { foliage: true, maxSize: 0.62 }),
  glyph(GLYPH.MUSHROOM, '🍄', ROLE.TERRAIN, VERB.NONE, 0.4, true, false, { foliage: true, maxSize: 0.56 }),
  glyph(GLYPH.CACTUS, '🌵', ROLE.TERRAIN, VERB.NONE, 0.48, true, false, { foliage: true, maxSize: 0.68 }),
  glyph(GLYPH.BUSH, '🪴', ROLE.TERRAIN, VERB.NONE, 0.56, true, false, { foliage: true, bush: true, maxSize: 1.12 }),
  glyph(GLYPH.SHRUB, '🎋', ROLE.TERRAIN, VERB.NONE, 0.54, true, false, { foliage: true, bush: true, maxSize: 1.08 }),
  glyph(GLYPH.TREE, '🌳', ROLE.TERRAIN, VERB.NONE, 0.7, true, false, {
    foliage: true, tree: true, maxSize: 2.05, matureId: GLYPH.TREE_LARGE,
  }),
  glyph(GLYPH.EVERGREEN, '🌲', ROLE.TERRAIN, VERB.NONE, 0.68, true, false, {
    foliage: true, tree: true, maxSize: 2.15, matureId: GLYPH.EVERGREEN_LARGE,
  }),
  glyph(GLYPH.PALM, '🌴', ROLE.TERRAIN, VERB.NONE, 0.66, true, false, {
    foliage: true, tree: true, maxSize: 1.95, matureId: GLYPH.PALM_LARGE,
  }),
  glyph(GLYPH.TREE_LARGE, '🌳', ROLE.TERRAIN, VERB.NONE, 2.05, true, true, {
    foliage: true, tree: true, maxSize: 2.12,
  }),
  glyph(GLYPH.EVERGREEN_LARGE, '🌲', ROLE.TERRAIN, VERB.NONE, 2.15, true, true, {
    foliage: true, tree: true, maxSize: 2.22,
  }),
  glyph(GLYPH.PALM_LARGE, '🌴', ROLE.TERRAIN, VERB.NONE, 1.95, true, true, {
    foliage: true, tree: true, maxSize: 2.02,
  }),
  glyph(GLYPH.BEAM_H, '─', ROLE.EFFECT, VERB.BEAM, 1, false, false),
  glyph(GLYPH.BEAM_V, '│', ROLE.EFFECT, VERB.BEAM, 1, false, false),
  glyph(GLYPH.BEAM_D1, '╱', ROLE.EFFECT, VERB.BEAM, 1, false, false),
  glyph(GLYPH.BEAM_D2, '╲', ROLE.EFFECT, VERB.BEAM, 1, false, false),
]);

export function glyphById(id) {
  return glyphs.find((entry) => entry.id === id);
}

export function jitteredMaxSize(glyph, unit) {
  const base = glyph?.maxSize ?? glyph?.size ?? 0;
  const t = Number.isFinite(unit) ? Math.min(Math.max(unit, 0), 1) : 0.5;
  return base * (1 - MAX_SIZE_JITTER / 2 + t * MAX_SIZE_JITTER);
}

export function growPlantMark(mark, step = PLANT_GROW_STEP) {
  const glyph = glyphById(mark.glyphId);
  if (!glyph?.foliage) return mark;
  const maxSize = Number.isFinite(mark.maxSize) ? mark.maxSize : jitteredMaxSize(glyph, 0.5);
  const size = Number.isFinite(mark.size) ? mark.size : glyph.size;
  mark.maxSize = maxSize;
  mark.size = Math.min(maxSize, size + step);
  if (glyph.matureId && mark.size >= maxSize - 1e-9) {
    mark.glyphId = glyph.matureId;
  }
  return mark;
}

function glyph(id, character, role, verb, size, flammable, solid, extras = {}) {
  return Object.freeze({
    id,
    character,
    role,
    verb,
    size,
    flammable,
    solid,
    contour: extras.contour ?? false,
    aimTurn: extras.aimTurn ?? null,
    holdReach: extras.holdReach ?? 0.46,
    holdSide: extras.holdSide ?? 0.2,
    foliage: extras.foliage ?? false,
    tree: extras.tree ?? false,
    bush: extras.bush ?? false,
    lean: extras.lean ?? (extras.tree ? TREE_LEAN : extras.foliage ? PLANT_LEAN : 0),
    maxSize: extras.maxSize ?? size,
    matureId: extras.matureId ?? null,
  });
}
