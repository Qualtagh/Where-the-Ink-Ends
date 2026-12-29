import { ACTOR_RADIUS, tryMove } from './combat.js';
import { glyphs } from './glyphs.js';
import PF from './pathfinding-lib.js';

export const PATH_CELL = 0.5;

const WAYPOINT_REACH = 0.12;
const WALK_SAMPLE = 0.15;
const SOLID_BUCKET = 2;
const REPATH_GOAL = 0.7;
const REPATH_SECONDS = 0.35;
const FINDER_OPTIONS = {
  diagonalMovement: PF.DiagonalMovement.OnlyWhenNoObstacles,
};
const SOLID_GLYPHS = new Map(
  glyphs.filter((glyph) => glyph.solid).map((glyph) => [glyph.id, glyph]),
);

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
  const buckets = bucketSolids(solids, world.width, world.height, radius);
  return {
    matrix,
    cols,
    rows,
    radius,
    solids,
    buckets: buckets.cells,
    bucketCols: buckets.cols,
    bucketRows: buckets.rows,
    width: world.width,
    height: world.height,
    key: solidsKey(world, solids, radius),
    generation: 1,
    grid: new PF.Grid(matrix),
    finder: new PF.JumpPointFinder(FINDER_OPTIONS),
  };
}

export function ensureWalkNav(world, previous = world.walkNav) {
  const solids = solidObstacles(world);
  const key = solidsKey(world, solids, previous?.radius ?? ACTOR_RADIUS);
  if (
    previous
    && previous.key === key
    && previous.width === world.width
    && previous.height === world.height
  ) {
    return previous;
  }
  const nav = createWalkNav(world, previous?.radius ?? ACTOR_RADIUS);
  nav.generation = (previous?.generation ?? 0) + 1;
  return nav;
}

export function findRoute(world, from, to, nav = ensureWalkNav(world)) {
  if (clearWalk(nav, from.x, from.y, to.x, to.y)) {
    return [{ x: to.x, y: to.y }];
  }
  const start = nearestWalkable(nav, cellOf(from.x, nav.cols), cellOf(from.y, nav.rows));
  const goal = nearestWalkable(nav, cellOf(to.x, nav.cols), cellOf(to.y, nav.rows));
  if (!start || !goal) return [];
  const grid = searchGrid(nav);
  resetSearchGrid(grid);
  const finder = nav.finder ?? new PF.JumpPointFinder(FINDER_OPTIONS);
  const cells = finder.findPath(start.ix, start.iy, goal.ix, goal.iy, grid);
  if (cells.length === 0) return [];
  const corners = PF.Util.compressPath(cells);
  const points = corners.map(([ix, iy]) => cellCenter(ix, iy));
  points[0] = { x: from.x, y: from.y };
  if (!walkBlocked(nav, to.x, to.y)) {
    points[points.length - 1] = { x: to.x, y: to.y };
  }
  return pullRoute(nav, points).slice(1);
}

export function stepAlongPath(world, entity, x, y, dt, speed, nav = ensureWalkNav(world)) {
  const route = routeFor(entity, world, x, y, dt, nav);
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

function routeFor(entity, world, x, y, dt, nav) {
  if (clearWalk(nav, entity.x, entity.y, x, y)) {
    clearPathCache(entity);
    return [{ x, y }];
  }
  if (cachedRouteUsable(entity, x, y, nav)) {
    entity.pathAge = (entity.pathAge ?? 0) + (dt ?? 0);
    return entity.pathPoints;
  }
  const route = findRoute(world, entity, { x, y }, nav);
  entity.pathPoints = route;
  entity.pathGoalX = x;
  entity.pathGoalY = y;
  entity.pathAge = 0;
  entity.pathGeneration = nav.generation;
  return route;
}

function cachedRouteUsable(entity, x, y, nav) {
  if (!entity.pathPoints || entity.pathPoints.length === 0) return false;
  if (entity.pathGeneration !== nav.generation) return false;
  if ((entity.pathAge ?? 0) >= REPATH_SECONDS) return false;
  if (Math.hypot(x - entity.pathGoalX, y - entity.pathGoalY) > REPATH_GOAL) return false;
  const next = nextWaypoint(entity, entity.pathPoints);
  if (!next) return false;
  return clearWalk(nav, entity.x, entity.y, next.x, next.y);
}

function clearPathCache(entity) {
  entity.pathPoints = null;
  entity.pathGoalX = null;
  entity.pathGoalY = null;
  entity.pathAge = 0;
  entity.pathGeneration = 0;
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

export function navBlocks(nav, x, y) {
  return walkBlocked(nav, x, y);
}

function walkBlocked(nav, x, y) {
  const radius = nav.radius;
  if (x < radius || y < radius || x > nav.width - radius || y > nav.height - radius) {
    return true;
  }
  const solids = solidsNear(nav, x, y);
  for (const solid of solids) {
    const dx = solid.x - x;
    const dy = solid.y - y;
    const reach = solid.radius + radius;
    if (dx * dx + dy * dy <= reach * reach) {
      return true;
    }
  }
  return false;
}

function solidsNear(nav, x, y) {
  if (!nav.buckets) return nav.solids;
  const ix = clamp(Math.floor(x / SOLID_BUCKET), 0, nav.bucketCols - 1);
  const iy = clamp(Math.floor(y / SOLID_BUCKET), 0, nav.bucketRows - 1);
  return nav.buckets[iy][ix];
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

function bucketSolids(solids, width, height, radius) {
  const cols = Math.max(1, Math.ceil(width / SOLID_BUCKET));
  const rows = Math.max(1, Math.ceil(height / SOLID_BUCKET));
  const cells = [];
  for (let iy = 0; iy < rows; iy += 1) {
    const row = [];
    for (let ix = 0; ix < cols; ix += 1) row.push([]);
    cells.push(row);
  }
  for (const solid of solids) {
    const reach = solid.radius + radius;
    const minIx = clamp(Math.floor((solid.x - reach) / SOLID_BUCKET), 0, cols - 1);
    const maxIx = clamp(Math.floor((solid.x + reach) / SOLID_BUCKET), 0, cols - 1);
    const minIy = clamp(Math.floor((solid.y - reach) / SOLID_BUCKET), 0, rows - 1);
    const maxIy = clamp(Math.floor((solid.y + reach) / SOLID_BUCKET), 0, rows - 1);
    for (let iy = minIy; iy <= maxIy; iy += 1) {
      for (let ix = minIx; ix <= maxIx; ix += 1) {
        cells[iy][ix].push(solid);
      }
    }
  }
  return { cells, cols, rows };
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
    const glyph = SOLID_GLYPHS.get(item.glyphId);
    if (!glyph) continue;
    const size = Number.isFinite(item.size) ? item.size : glyph.size;
    solids.push({ x: item.x, y: item.y, radius: size / 2 });
  }
}

function solidsKey(world, solids, radius) {
  let key = `${world.width}x${world.height}:${radius}:${solids.length}`;
  for (const solid of solids) {
    key += `|${solid.x},${solid.y},${solid.radius}`;
  }
  return key;
}

function searchGrid(nav) {
  if (!nav.grid) nav.grid = new PF.Grid(nav.matrix);
  return nav.grid;
}

function resetSearchGrid(grid) {
  for (let iy = 0; iy < grid.height; iy += 1) {
    const row = grid.nodes[iy];
    for (let ix = 0; ix < grid.width; ix += 1) {
      const node = row[ix];
      node.g = 0;
      node.f = 0;
      node.h = 0;
      node.opened = false;
      node.closed = false;
      node.tested = false;
      node.parent = null;
    }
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
