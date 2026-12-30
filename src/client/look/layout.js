export const FIELD = Object.freeze({ width: 64, height: 38 });
export const HOUSE = Object.freeze({ left: 13, top: 9, right: 23, bottom: 16, doorX: 18 });
export const CAMPFIRE = Object.freeze({ x: 27.5, y: 21 });
export const BLIGHT_START = 49;

const TURRETS = Object.freeze([{ x: 34, y: 16.5 }, { x: 34, y: 24.5 }]);
const FURNITURE = Object.freeze([
  ['bed', 15.5, 12.4], ['books', 17.2, 11.4], ['table', 20.4, 13.2], ['candle', 20.4, 12.55],
  ['chair', 21.8, 13.8], ['barrel', 22.2, 11.5], ['crate', 15, 15.2], ['vase', 19.1, 11.4],
  ['crate', 24.8, 16.4], ['barrel', 25.7, 16.7], ['stump', 25.6, 21.8], ['stump', 29.3, 22.3],
  ['tent', 22.6, 23.5], ['sign', 32.2, 18.3], ['lantern', 19.6, 17.6], ['lantern', 36.2, 19],
  ['lantern', 36.2, 22.6], ['rock', 45.5, 12], ['rock', 46.8, 27], ['grave', 47.4, 17], ['grave', 48.6, 18.4],
]);
const TREE_CLEARINGS = Object.freeze([
  { x: 18, y: 13, radius: 8.5 }, { x: 27, y: 21, radius: 8.5 }, { x: 36, y: 20.5, radius: 7 },
]);

export const TERRAIN = Object.freeze({
  GRASS: 'grass', FOREST: 'forest', DIRT: 'dirt', WATER: 'water', PLANK: 'plank', BLIGHT: 'blight',
});

export function hash(x, y = 0) {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

export function noise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const ease = (t) => t * t * (3 - 2 * t);
  const fx = ease(x - ix);
  const fy = ease(y - iy);
  const top = hash(ix, iy) * (1 - fx) + hash(ix + 1, iy) * fx;
  const bottom = hash(ix, iy + 1) * (1 - fx) + hash(ix + 1, iy + 1) * fx;
  return top * (1 - fy) + bottom * fy;
}

export function terrainAt(x, y) {
  if (insideHouse(x, y)) return TERRAIN.PLANK;
  const stream = Math.abs(x - streamX(y));
  if (stream < 2.6 && Math.abs(y - pathY(x)) < 1.25) return TERRAIN.PLANK;
  if (stream < 1.7 + noise(x * 0.8, y * 0.8) * 0.7) return TERRAIN.WATER;
  if (blightAt(x, y) > 0) return TERRAIN.BLIGHT;
  if (onPath(x, y)) return TERRAIN.DIRT;
  return forestAt(x, y) > 0.5 ? TERRAIN.FOREST : TERRAIN.GRASS;
}

export function blightAt(x, y) {
  return Math.min(1, (x - BLIGHT_START + (noise(x * 0.35, y * 0.35) - 0.5) * 9) / 7);
}

export function streamX(y) {
  return 40.5 + Math.sin(y * 0.22) * 1.6;
}

export function isWall(tileX, tileY) {
  const { left, top, right, bottom, doorX } = HOUSE;
  if (tileX < left || tileX > right || tileY < top || tileY > bottom) return false;
  if (tileX === doorX && tileY === bottom) return false;
  return tileX === left || tileX === right || tileY === top || tileY === bottom;
}

export function wallTiles() {
  const tiles = [];
  for (let y = HOUSE.top; y <= HOUSE.bottom; y += 1) {
    for (let x = HOUSE.left; x <= HOUSE.right; x += 1) if (isWall(x, y)) tiles.push({ x, y });
  }
  return tiles;
}

export function placeProps() {
  const props = FURNITURE.map(([kind, x, y]) => ({ kind, x, y, size: 1 }));
  for (const turret of TURRETS) props.push({ kind: 'turret', ...turret, size: 1 });
  for (let row = 0; row < FIELD.height / 1.7; row += 1) {
    for (let column = 0; column < FIELD.width / 1.7; column += 1) {
      const x = (column + hash(column, row)) * 1.7;
      const y = (row + hash(row, column + 50)) * 1.7;
      const plant = plantFor(x, y, hash(column + 9, row + 7));
      if (plant) props.push({ kind: plant, x, y, size: 0.8 + hash(column, row + 90) * 0.45 });
    }
  }
  return props;
}

function plantFor(x, y, roll) {
  const ground = terrainAt(x, y);
  if (ground === TERRAIN.BLIGHT) return roll < 0.1 ? 'deadTree' : null;
  if (ground !== TERRAIN.FOREST && ground !== TERRAIN.GRASS) return null;
  if (TREE_CLEARINGS.some((spot) => Math.hypot(x - spot.x, y - spot.y) < spot.radius)) {
    return !insideHouse(x, y - 1) && !insideHouse(x, y + 0.5) && roll < 0.07 ? 'herb' : null;
  }
  if (ground === TERRAIN.FOREST) {
    if (roll < 0.42) return 'pine';
    if (roll < 0.62) return 'oak';
    if (roll < 0.7) return 'mushroom';
    return roll < 0.8 ? 'fern' : null;
  }
  if (roll < 0.05) return 'oak';
  return roll < 0.13 ? 'herb' : null;
}

function insideHouse(x, y) {
  return x >= HOUSE.left && x < HOUSE.right + 1 && y >= HOUSE.top && y < HOUSE.bottom + 1;
}

function forestAt(x, y) {
  const edge = Math.max(0, 1 - Math.min(x, y, FIELD.height - y) / 9);
  return edge * 0.55 + noise(x * 0.16 + 5, y * 0.16) * 0.62;
}

function pathY(x) {
  return 20.6 + Math.sin(x * 0.18) * 0.9;
}

function onPath(x, y) {
  const wobble = (noise(x * 1.3, y * 1.3) - 0.5) * 0.9;
  if (Math.hypot(x - CAMPFIRE.x, (y - CAMPFIRE.y) * 1.3) < 3.4 + wobble) return true;
  if (x > HOUSE.doorX && Math.abs(y - pathY(x)) < 1 + wobble) return true;
  return Math.abs(x - HOUSE.doorX - 0.5) < 0.9 + wobble && y > HOUSE.bottom && y < 21.5;
}
