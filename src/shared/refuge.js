import { ARRIVAL } from './gate.js';
import { insideHouse, REFUGE_HOUSES, wallsOf } from './houses.js';
import { noise } from './noise.js';
import { tileAt } from './plan.js';
import { scatterPlants, wildPlant } from './plants.js';
import { PAGE_END } from './road.js';
import { TERRAIN } from './terrain.js';
import { ancientTrees, isWildwood } from './wildwood.js';

// The land far from the border. It lies on the same page as the border, below the road, and only the gate leads there.
export const REFUGE = Object.freeze({ left: 0, top: PAGE_END, right: 96, bottom: PAGE_END + 72 });
export const REFUGE_FIRE = Object.freeze({ x: 48, y: 151, light: 9 });

const POND = Object.freeze({ x: 21, y: 169, width: 9, height: 5.5 });
const FIELDS = Object.freeze([{ left: 18, top: 138, right: 28, bottom: 145 }, { left: 55, top: 124, right: 71, bottom: 131 }]);
const ROAD = Object.freeze({ from: 24, to: 88 });
const CLEARINGS = Object.freeze([
  { x: 35, y: 143, radius: 10 }, { x: 49, y: 146, radius: 12 }, { x: 62, y: 146, radius: 12 }, { x: 23, y: 143, radius: 8 }, { x: 63, y: 128, radius: 10 }, { x: 67, y: 157, radius: 7 }, { x: 86, y: 151, radius: 4 },
]);
const WALL = Object.freeze({ column: 88, reach: 4 });

export const REFUGE_SPOTS = Object.freeze({
  camp: Object.freeze({ x: 34.5, y: 147.8 }),
  infirmary: Object.freeze({ x: 67, y: 160 }),
  folk: Object.freeze({
    elder: { x: 37.4, y: 147.6 }, cow: { x: 26, y: 149.4 }, trader: { x: 60.4, y: 145 }, sister: { x: 51.8, y: 149.2 },
    mage: { x: 60.4, y: 153.2 }, knight: { x: 63.6, y: 157.2 }, gatekeeper: { x: 86, y: 153 },
  }),
  wardens: Object.freeze([[[55.5, 145.4], [69, 145.4]], [[46, 155], [58, 157]], [[53.6, 133.4], [40.6, 134]]]),
});

const FURNITURE = Object.freeze([
  ['bed', 32.2, 141.4], ['table', 37, 142.6], ['candle', 37, 141.95], ['chair', 35.7, 142.8], ['books', 34.6, 140.4, { words: ['blightRat', 'to', 'bell', 'to', 'pine', 'heart'] }], ['lantern', 36.4, 146.8], ['stump', 29, 147.6],
  ['bed', 46.2, 139, { owned: true }], ['chair', 49.6, 139.4, { owned: true }], ['vase', 51.2, 138.4, { owned: true }], ['candle', 48, 138.2],
  ['crate', 59.8, 138.4, { owned: true }], ['crate', 61, 138.2, { owned: true }], ['barrel', 65.8, 138.6, { owned: true }], ['chest', 63.8, 138.4, { owned: true, holds: { potion: 2 } }],
  ['table', 58.4, 145.4, { owned: true }], ['lantern', 64.4, 143.8, { owned: true }], ['cart', 66.8, 144.6, { opened: true }],
  ['stump', 46, 152], ['stump', 50.2, 152.4], ['lantern', 44, 149], ['lantern', 54, 150.6],
  ['tent', 66, 156.6], ['tent', 70, 158.4], ['crate', 68, 156.4, { holds: { cloth: 2 } }], ['lantern', 67.8, 161.4], ['medkit', 64.6, 160.4],
  ['lantern', 86.2, 148.2], ['rock', 30.6, 165], ['fern', 13, 164], ['fern', 29.4, 171],
]);

export function refugeTerrain(x, y) {
  if (insideHouse(x, y)) return TERRAIN.PLANK;
  if (Math.hypot((x - POND.x) / POND.width, (y - POND.y) / POND.height) < 0.88 + noise(x * 0.6, y * 0.6) * 0.24) return TERRAIN.WATER;
  if (FIELDS.some(({ left, top, right, bottom }) => x >= left && x < right && y >= top && y < bottom)) return TERRAIN.FARM;
  if (onPath(x, y)) return TERRAIN.DIRT;
  return forestAt(x, y) > 0.5 ? TERRAIN.FOREST : TERRAIN.GRASS;
}

function roadY(x) {
  return 151.4 + Math.sin(x * 0.15) * 0.9;
}

function onPath(x, y) {
  const wobble = (noise(x * 1.3, y * 1.3) - 0.5) * 0.9;
  if (Math.hypot(x - REFUGE_FIRE.x, (y - REFUGE_FIRE.y) * 1.3) < 3.6 + wobble) return true;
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
      ...Object.values(REFUGE_HOUSES).flatMap((house) => [...wallsOf(house), { kind: 'door', x: house.doorX + 0.5, y: house.bottom + 0.5 }]),
      ...FURNITURE.map(([kind, x, y, contents]) => ({ kind, x, y, ...contents })),
    ],
  };
}
