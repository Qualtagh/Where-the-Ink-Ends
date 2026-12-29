import { TERRAIN_REACH } from './constants.js';

export function applyTerrain(world, dt) {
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
