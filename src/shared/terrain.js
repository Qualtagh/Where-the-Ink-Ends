import { ROLE, STATUS, TERRAIN_REACH } from './constants.js';
import { GLYPH, glyphById } from './glyphs.js';

export const FIRE_SPREAD_REACH = 0.9;
export const FIRE_BURN_SECONDS = 1.5;
export const WATER_REACH = 0.9;
export const HAZARD_REACH = 0.7;

export function applyTerrain(world, dt) {
  const marks = world.terrain ?? [];
  const entities = world.entities ?? [];
  const step = dt ?? 0;
  ageFireMarks(marks, step);
  spreadFire(marks, entities);
  douseFire(marks, entities);
  applyHazardStatus(marks, entities);
  return world;
}

export function terrainAt(world, x, y) {
  let nearest = null;
  let nearestDistance = TERRAIN_REACH;
  for (const mark of world.terrain) {
    const distance = Math.hypot(mark.x - x, mark.y - y);
    if (distance <= nearestDistance) {
      nearest = mark;
      nearestDistance = distance;
    }
  }
  return nearest;
}

export function blocked(world, x, y, radius) {
  const reach = radius ?? 0;
  return solidsOverlap(world.entities, x, y, reach)
    || solidsOverlap(world.terrain, x, y, reach);
}

function solidsOverlap(items, x, y, reach) {
  for (const item of items ?? []) {
    const glyph = glyphById(item.glyphId);
    if (!glyph?.solid) continue;
    const size = Number.isFinite(item.size) ? item.size : glyph.size;
    if (Math.hypot(item.x - x, item.y - y) <= reach + size / 2) {
      return true;
    }
  }
  return false;
}

function ageFireMarks(marks, dt) {
  for (const mark of marks) {
    if (mark.glyphId !== GLYPH.FIRE) continue;
    mark.burnAge = (mark.burnAge ?? 0) + dt;
    if (mark.burnAge >= FIRE_BURN_SECONDS) {
      mark.glyphId = GLYPH.ASH;
      delete mark.burnAge;
    }
  }
}

function spreadFire(marks, entities) {
  const fires = firePositions(marks, entities);
  if (fires.length === 0) return;
  for (const mark of marks) {
    if (!isFlammableTerrain(mark)) continue;
    if (!nearAny(mark, fires, FIRE_SPREAD_REACH)) continue;
    mark.glyphId = GLYPH.FIRE;
    mark.burnAge = 0;
  }
  for (const entity of entities) {
    if (!glyphById(entity.glyphId)?.flammable) continue;
    if (!nearAny(entity, fires, FIRE_SPREAD_REACH)) continue;
    entity.status = STATUS.BURN;
  }
}

function douseFire(marks, entities) {
  const waters = waterPositions(marks, entities);
  if (waters.length === 0) return;
  for (const mark of marks) {
    if (mark.glyphId !== GLYPH.FIRE) continue;
    if (!nearAny(mark, waters, WATER_REACH)) continue;
    mark.glyphId = GLYPH.WET;
    delete mark.burnAge;
  }
}

function applyHazardStatus(marks, entities) {
  const fires = firePositions(marks, entities);
  const waters = waterPositions(marks, entities);
  for (const entity of entities) {
    if (glyphById(entity.glyphId)?.role !== ROLE.ACTOR) continue;
    if (nearAny(entity, waters, HAZARD_REACH)) {
      entity.status = STATUS.WET;
    } else if (entity.status !== STATUS.WET && nearAny(entity, fires, HAZARD_REACH)) {
      entity.status = STATUS.BURN;
    }
  }
}

function firePositions(marks, entities) {
  const positions = [];
  for (const mark of marks) {
    if (mark.glyphId === GLYPH.FIRE) positions.push(mark);
  }
  for (const entity of entities) {
    if (entity.glyphId === GLYPH.FIRE) positions.push(entity);
  }
  return positions;
}

function waterPositions(marks, entities) {
  const positions = [];
  for (const mark of marks) {
    if (mark.glyphId === GLYPH.WET || mark.glyphId === GLYPH.WATER) {
      positions.push(mark);
    }
  }
  for (const entity of entities) {
    if (entity.glyphId === GLYPH.WATER) positions.push(entity);
  }
  return positions;
}

function isFlammableTerrain(mark) {
  const glyph = glyphById(mark.glyphId);
  return Boolean(glyph?.flammable && glyph.role === ROLE.TERRAIN);
}

function nearAny(point, others, reach) {
  return others.some((other) => (
    other !== point
    && Math.hypot(other.x - point.x, other.y - point.y) <= reach
  ));
}
