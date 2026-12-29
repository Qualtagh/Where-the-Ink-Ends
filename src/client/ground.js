import { groundColor, groundRegions } from '../shared/ground.js';

const GROUND_ALPHA = 0.42;

export function drawGround(graphics, world, camera) {
  graphics.clear();
  const regions = groundRegions(world.ground ?? [], world.width, world.height);
  for (const region of regions) {
    if (region.points.length < 3) continue;
    const flat = [];
    for (const point of region.points) {
      const screen = camera.toScreen(point.x, point.y);
      flat.push(screen.x, screen.y);
    }
    graphics.poly(flat);
    graphics.fill({ color: groundColor(region.tone), alpha: GROUND_ALPHA });
  }
}
