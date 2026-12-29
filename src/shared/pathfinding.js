import { ACTOR_RADIUS, tryMove } from './combat.js';
import { glyphById } from './glyphs.js';
import PF from './pathfinding-lib.js';

export const PATH_CELL = 0.5;

const WAYPOINT_REACH = 0.12;
const WALK_SAMPLE = 0.15;

export function createWalkNav(world, radius = ACTOR_RADIUS) {
  const cols = Math.max(1, Math.ceil(world.width / PATH_CELL));
  const rows = Math.max(1, Math.ceil(world.height / PATH_CELL));
  const matrix = [];
  for (let iy = 0; iy < rows; iy += 1) {
    const row = [];
    for (let ix = 0; ix < cols; ix += 1) {
      const center = cellCenter(ix, iy);
      const outOfBounds = center.x < radius
        || center.y < radius
        || center.x > world.width - radius
        || center.y > world.height - radius;
      row.push(outOfBounds ? 1 : 0);
    }
    matrix.push(row);
  }
  const solids = solidObstacles(world);
  stampSolids(solids, matrix, cols, rows, radius);
  return {
    matrix,
    cols,
    rows,
    radius,
    solids,
    width: world.width,
    height: world.height,
  };
}

export function findRoute(world, from, to, nav = createWalkNav(world)) {
  if (clearWalk(nav, from.x, from.y, to.x, to.y)) {
    return [{ x: to.x, y: to.y }];
  }
  const start = nearestWalkable(nav, cellOf(from.x, nav.cols), cellOf(from.y, nav.rows));
  const goal = nearestWalkable(nav, cellOf(to.x, nav.cols), cellOf(to.y, nav.rows));
  if (!start || !goal) return [];
  const grid = new PF.Grid(nav.matrix);
  const finder = new PF.JumpPointFinder({
    diagonalMovement: PF.DiagonalMovement.OnlyWhenNoObstacles,
  });
  const cells = finder.findPath(start.ix, start.iy, goal.ix, goal.iy, grid);
  if (cells.length === 0) return [];
  const points = cells.map(([ix, iy]) => cellCenter(ix, iy));
  points[0] = { x: from.x, y: from.y };
  if (!walkBlocked(nav, to.x, to.y)) {
    points[points.length - 1] = { x: to.x, y: to.y };
  }
  return pullRoute(nav, points).slice(1);
}

export function stepAlongPath(world, entity, x, y, dt, speed, nav = createWalkNav(world)) {
  const route = findRoute(world, entity, { x, y }, nav);
  const target = nextWaypoint(entity, route) ?? { x, y };
  const dx = target.x - entity.x;
  const dy = target.y - entity.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= 1e-6) return;
  const step = Math.min(distance, speed * dt);
  const nx = entity.x + (dx / distance) * step;
  const ny = entity.y + (dy / distance) * step;
  entity.facing = Math.atan2(dy, dx);
  tryMove(world, entity, nx, ny);
}

function nextWaypoint(entity, route) {
  for (const point of route) {
    if (Math.hypot(point.x - entity.x, point.y - entity.y) > WAYPOINT_REACH) {
      return point;
    }
  }
  return route[route.length - 1] ?? null;
}

function pullRoute(nav, points) {
  if (points.length <= 2) return points;
  const pulled = [points[0]];
  let anchor = 0;
  for (let i = 2; i < points.length; i += 1) {
    if (clearWalk(nav, points[anchor].x, points[anchor].y, points[i].x, points[i].y)) {
      continue;
    }
    pulled.push(points[i - 1]);
    anchor = i - 1;
  }
  pulled.push(points[points.length - 1]);
  return pulled;
}

function clearWalk(nav, x0, y0, x1, y1) {
  const distance = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(distance / WALK_SAMPLE));
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    if (walkBlocked(nav, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) {
      return false;
    }
  }
  return true;
}

function walkBlocked(nav, x, y) {
  const radius = nav.radius;
  if (x < radius || y < radius || x > nav.width - radius || y > nav.height - radius) {
    return true;
  }
  for (const solid of nav.solids) {
    if (Math.hypot(solid.x - x, solid.y - y) <= solid.radius + radius) {
      return true;
    }
  }
  return false;
}

function stampSolids(solids, matrix, cols, rows, radius) {
  for (const solid of solids) {
    const reach = solid.radius + radius;
    const minIx = clamp(Math.floor((solid.x - reach) / PATH_CELL), 0, cols - 1);
    const maxIx = clamp(Math.floor((solid.x + reach) / PATH_CELL), 0, cols - 1);
    const minIy = clamp(Math.floor((solid.y - reach) / PATH_CELL), 0, rows - 1);
    const maxIy = clamp(Math.floor((solid.y + reach) / PATH_CELL), 0, rows - 1);
    for (let iy = minIy; iy <= maxIy; iy += 1) {
      for (let ix = minIx; ix <= maxIx; ix += 1) {
        const center = cellCenter(ix, iy);
        if (Math.hypot(center.x - solid.x, center.y - solid.y) <= reach) {
          matrix[iy][ix] = 1;
        }
      }
    }
  }
}

function nearestWalkable(nav, ix, iy) {
  if (walkableCell(nav, ix, iy)) return { ix, iy };
  const limit = Math.max(nav.cols, nav.rows);
  for (let ring = 1; ring <= limit; ring += 1) {
    for (let dy = -ring; dy <= ring; dy += 1) {
      for (let dx = -ring; dx <= ring; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
        const nx = ix + dx;
        const ny = iy + dy;
        if (walkableCell(nav, nx, ny)) return { ix: nx, iy: ny };
      }
    }
  }
  return null;
}

function walkableCell(nav, ix, iy) {
  return ix >= 0 && iy >= 0 && ix < nav.cols && iy < nav.rows && nav.matrix[iy][ix] === 0;
}

function solidObstacles(world) {
  const solids = [];
  collectSolids(solids, world.entities);
  collectSolids(solids, world.terrain);
  return solids;
}

function collectSolids(solids, items) {
  for (const item of items ?? []) {
    const glyph = glyphById(item.glyphId);
    if (!glyph?.solid) continue;
    const size = Number.isFinite(item.size) ? item.size : glyph.size;
    solids.push({ x: item.x, y: item.y, radius: size / 2 });
  }
}

function cellOf(value, count) {
  return clamp(Math.floor(value / PATH_CELL), 0, count - 1);
}

function cellCenter(ix, iy) {
  return {
    x: (ix + 0.5) * PATH_CELL,
    y: (iy + 0.5) * PATH_CELL,
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
