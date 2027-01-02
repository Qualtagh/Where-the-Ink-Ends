import { isInCottageWood } from './cottage.js';
import { ARRIVAL } from './gate.js';
import { insideHouse, REFUGE_HOUSES, wallsOf } from './houses.js';
import { noise } from './noise.js';
import { tileAt } from './plan.js';
import { scatterPlants, wildPlant } from './plants.js';
import { CAMP_FIRE, CAMP_GROUNDS } from './refugee-camp.js';
import { PAGE_END } from './road.js';
import { TERRAIN } from './terrain.js';
import { ancientTrees, isWildwood } from './wildwood.js';

// The land far from the border. It lies on the same page as the border, below the road, and only the gate leads there.
export const REFUGE = Object.freeze({ left: 0, top: PAGE_END, right: 96, bottom: PAGE_END + 72 });

const POND = Object.freeze({ x: 21, y: 169, width: 9, height: 5.5 });
const FIELDS = Object.freeze([{ left: 18, top: 138, right: 28, bottom: 145 }, { left: 55, top: 124, right: 71, bottom: 131 }]);
const ROAD = Object.freeze({ from: 24, to: 88 });
const CLEARINGS = Object.freeze([
  ...CAMP_GROUNDS, { x: 35, y: 143, radius: 10 }, { x: 23, y: 143, radius: 8 }, { x: 63, y: 128, radius: 10 }, { x: 86, y: 151, radius: 4 },
]);
const WALL = Object.freeze({ column: 88, reach: 4 });

const STEWARDS = Object.freeze({ owned: true });
const FURNITURE = Object.freeze([
  ['bed', 32.2, 141.4, STEWARDS], ['table', 37, 142.6, STEWARDS], ['candle', 37, 141.95], ['chair', 35.7, 142.8, STEWARDS], ['books', 34.6, 140.4, { ...STEWARDS, words: ['wheat', 'wheat', 'wheat', 'to', 'bread'] }], ['lantern', 36.4, 146.8, STEWARDS], ['stump', 29, 147.6],
  ['lantern', 86.2, 148.2], ['rock', 30.6, 165], ['fern', 13, 164], ['fern', 29.4, 171],
]);

export function refugeTerrain(x, y) {
  if (insideHouse(x, y)) return TERRAIN.PLANK;
  if (Math.hypot((x - POND.x) / POND.width, (y - POND.y) / POND.height) < 0.88 + noise(x * 0.6, y * 0.6) * 0.24) return TERRAIN.WATER;
  if (FIELDS.some(({ left, top, right, bottom }) => x >= left && x < right && y >= top && y < bottom)) return TERRAIN.FARM;
  if (onPath(x, y)) return TERRAIN.DIRT;
  return isInCottageWood(x, y) || forestAt(x, y) > 0.5 ? TERRAIN.FOREST : TERRAIN.GRASS;
}

function roadY(x) {
  return 151.4 + Math.sin(x * 0.15) * 0.9;
}

function onPath(x, y) {
  const wobble = (noise(x * 1.3, y * 1.3) - 0.5) * 0.9;
  if (Math.hypot(x - CAMP_FIRE.x, (y - CAMP_FIRE.y) * 1.3) < 3.6 + wobble) return true;
  if (Math.hypot(x - ARRIVAL.x, (y - ARRIVAL.y) * 1.3) < 2.4 + wobble) return true;
  if (x > ROAD.from && x < ROAD.to && Math.abs(y - roadY(x)) < 1 + wobble) return true;
  return Object.values(REFUGE_HOUSES).some(({ doorX, bottom }) => Math.abs(x - doorX - 0.5) < 0.9 + wobble && y > bottom && y < roadY(x));
}

function forestAt(x, y) {
  const inward = Math.min(x, REFUGE.right - x, y - REFUGE.top, REFUGE.bottom - y);
  return Math.max(0, 1 - inward / 15) * 0.65 + noise(x * 0.13 + 5, y * 0.13) * 0.62;
}

function plantFor(x, y, roll) {
  const ground = refugeTerrain(x, y);
  if (isWildwood(x, y) || (ground !== TERRAIN.FOREST && ground !== TERRAIN.GRASS)) return null;
  if (CLEARINGS.some((spot) => Math.hypot(x - spot.x, y - spot.y) < spot.radius)) return !insideHouse(x, y - 1) && !insideHouse(x, y + 0.5) && roll < 0.05 ? 'herb' : null;
  return wildPlant(ground, roll);
}

function wheat({ left, top, right, bottom }) {
  const rows = [];
  for (let y = top + 1; y < bottom; y += 1.1) for (let x = left + 0.8; x < right - 0.4; x += 0.8) rows.push({ kind: 'wheat', x, y });
  return rows;
}

function rampart() {
  const middle = Math.floor(roadY(WALL.column));
  return Array.from({ length: WALL.reach * 2 + 1 }, (_, i) => tileAt('wall', { column: WALL.column, row: middle - WALL.reach + i }));
}

export function createRefugePlace() {
  return {
    name: 'refuge', chambers: [], sentries: [],
    props: [
      ...scatterPlants(REFUGE, plantFor), ...ancientTrees(REFUGE), ...wheat(FIELDS[1]), ...rampart(),
      ...wallsOf(REFUGE_HOUSES.steward), { kind: 'door', x: REFUGE_HOUSES.steward.doorX + 0.5, y: REFUGE_HOUSES.steward.bottom + 0.5 },
      ...FURNITURE.map(([kind, x, y, contents]) => ({ kind, x, y, ...contents })),
    ],
  };
}
