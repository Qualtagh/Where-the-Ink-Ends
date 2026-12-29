export function applyTerrain(world, dt) {
  return world;
}

export function terrainAt(world, x, y) {
  const cellX = Math.floor(x);
  const cellY = Math.floor(y);
  if (cellY < 0 || cellX < 0 || cellY >= world.height || cellX >= world.width) {
    return null;
  }
  return world.terrain[cellY][cellX];
}
