import { WORLD_HEIGHT, WORLD_WIDTH } from './constants.js';

const GROUND_SEED_AREA = 36;
const EDGE_JITTER_STEPS = 5;
const EDGE_JITTER_SPAN = 0.55;
const WARP_SPAN = 0.38;
const CLIP_EPS = 1e-9;

const GROUND_INK = Object.freeze([
  Object.freeze({ r: 232, g: 214, b: 186 }),
  Object.freeze({ r: 236, g: 220, b: 198 }),
  Object.freeze({ r: 214, g: 224, b: 196 }),
  Object.freeze({ r: 200, g: 202, b: 158 }),
  Object.freeze({ r: 176, g: 196, b: 136 }),
  Object.freeze({ r: 150, g: 164, b: 118 }),
]);

export function scatterGround() {
  const patches = [];
  const count = groundSeedCount();
  for (let i = 0; i < count; i += 1) {
    patches.push({
      id: `ground${i}`,
      x: hash(i * 3 + 401) * WORLD_WIDTH,
      y: hash(i * 3 + 402) * WORLD_HEIGHT,
      tone: hash(i + 443),
    });
  }
  return patches;
}

function groundSeedCount() {
  return Math.max(8, Math.round((WORLD_WIDTH * WORLD_HEIGHT) / GROUND_SEED_AREA));
}

export function groundRegions(seeds, width, height) {
  const list = seeds ?? [];
  return list.map((seed, index) => ({
    tone: seed.tone,
    points: jitterCell(voronoiCell(list, index, width, height), width, height),
  }));
}

export function groundColor(tone) {
  const t = Number.isFinite(tone) ? Math.min(Math.max(tone, 0), 0.999999) : 0.5;
  const ink = GROUND_INK[Math.floor(t * GROUND_INK.length)];
  return (ink.r << 16) | (ink.g << 8) | ink.b;
}

export function regionContains(region, point) {
  const points = region?.points ?? [];
  if (points.length < 3) return false;
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const a = points[i];
    const b = points[j];
    const crosses = (a.y > point.y) !== (b.y > point.y)
      && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y + CLIP_EPS) + a.x;
    if (crosses) inside = !inside;
  }
  return inside;
}

function voronoiCell(seeds, index, width, height) {
  let cell = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ];
  const origin = seeds[index];
  for (let other = 0; other < seeds.length; other += 1) {
    if (other === index) continue;
    const neighbor = seeds[other];
    const nx = neighbor.x - origin.x;
    const ny = neighbor.y - origin.y;
    if (Math.hypot(nx, ny) < CLIP_EPS) continue;
    const limit = (neighbor.x * neighbor.x + neighbor.y * neighbor.y
      - origin.x * origin.x - origin.y * origin.y) / 2;
    cell = clipHalfPlane(cell, nx, ny, limit);
    if (cell.length < 3) return cell;
  }
  return cell;
}

function clipHalfPlane(polygon, nx, ny, limit) {
  if (polygon.length === 0) return polygon;
  const clipped = [];
  for (let i = 0; i < polygon.length; i += 1) {
    const current = polygon[i];
    const next = polygon[(i + 1) % polygon.length];
    const currentIn = nx * current.x + ny * current.y <= limit + CLIP_EPS;
    const nextIn = nx * next.x + ny * next.y <= limit + CLIP_EPS;
    if (currentIn && nextIn) {
      clipped.push(next);
    } else if (currentIn && !nextIn) {
      clipped.push(intersect(current, next, nx, ny, limit));
    } else if (!currentIn && nextIn) {
      clipped.push(intersect(current, next, nx, ny, limit));
      clipped.push(next);
    }
  }
  return clipped;
}

function intersect(a, b, nx, ny, limit) {
  const da = nx * a.x + ny * a.y - limit;
  const db = nx * b.x + ny * b.y - limit;
  const t = da / (da - db);
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  };
}

function jitterCell(cell, width, height) {
  if (cell.length < 3) return cell;
  const points = [];
  for (let i = 0; i < cell.length; i += 1) {
    const start = cell[i];
    const end = cell[(i + 1) % cell.length];
    const edge = jitterEdge(start, end, width, height);
    for (let j = 0; j < edge.length - 1; j += 1) {
      points.push(warpPoint(edge[j], width, height));
    }
  }
  return points;
}

function warpPoint(point, width, height) {
  if (onWorldRim(point, width, height)) return point;
  return {
    x: clamp(point.x + (smoothNoise(point.x * 0.37, point.y * 0.37) - 0.5) * 2 * WARP_SPAN, 0, width),
    y: clamp(point.y + (smoothNoise(point.x * 0.37 + 17, point.y * 0.37 + 9) - 0.5) * 2 * WARP_SPAN, 0, height),
  };
}

function onWorldRim(point, width, height) {
  return near(point.x, 0) || near(point.x, width) || near(point.y, 0) || near(point.y, height);
}

function smoothNoise(x, y) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = fade(x - x0);
  const ty = fade(y - y0);
  const n00 = hash(x0 * 19.1 + y0 * 47.3);
  const n10 = hash((x0 + 1) * 19.1 + y0 * 47.3);
  const n01 = hash(x0 * 19.1 + (y0 + 1) * 47.3);
  const n11 = hash((x0 + 1) * 19.1 + (y0 + 1) * 47.3);
  return lerp(lerp(n00, n10, tx), lerp(n01, n11, tx), ty);
}

function fade(t) {
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function jitterEdge(start, end, width, height) {
  if (onWorldEdge(start, end, width, height)) return [start, end];
  const forward = comparePoints(start, end) <= 0;
  const from = forward ? start : end;
  const to = forward ? end : start;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length < CLIP_EPS) return [start, end];
  const nx = -dy / length;
  const ny = dx / length;
  const key = edgeSeed(from, to);
  const amp = Math.min(EDGE_JITTER_SPAN, length * 0.18);
  const points = [from];
  for (let step = 1; step < EDGE_JITTER_STEPS; step += 1) {
    const t = step / EDGE_JITTER_STEPS;
    const offset = (hash(key + step * 17) - 0.5) * 2 * amp;
    points.push({
      x: clamp(from.x + dx * t + nx * offset, 0, width),
      y: clamp(from.y + dy * t + ny * offset, 0, height),
    });
  }
  points.push(to);
  return forward ? points : points.reverse();
}

function onWorldEdge(a, b, width, height) {
  return (near(a.x, 0) && near(b.x, 0))
    || (near(a.x, width) && near(b.x, width))
    || (near(a.y, 0) && near(b.y, 0))
    || (near(a.y, height) && near(b.y, height));
}

function comparePoints(a, b) {
  if (Math.abs(a.x - b.x) > CLIP_EPS) return a.x - b.x;
  return a.y - b.y;
}

function edgeSeed(a, b) {
  return Math.round(a.x * 1000) * 13
    + Math.round(a.y * 1000) * 29
    + Math.round(b.x * 1000) * 47
    + Math.round(b.y * 1000) * 71;
}

function near(value, target) {
  return Math.abs(value - target) <= 1e-6;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function hash(n) {
  const value = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return value - Math.floor(value);
}
