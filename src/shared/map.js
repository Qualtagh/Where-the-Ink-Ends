import { CAVE, CAVE_PLACE } from './cave.js';
import { eraseUnwritten } from './erasure.js';
import { COW_SPOT, FARM, FARM_PLACE } from './farm.js';
import { GATE } from './gate.js';
import { cellCentre, createGrid, isSolid } from './grid.js';
import { HOUSE, insideHouse, wallsOf } from './houses.js';
import { noise } from './noise.js';
import { OUTPOST, OUTPOST_PLACE } from './outpost.js';
import { isInside, tileAt } from './plan.js';
import { scatterPlants, wildPlant } from './plants.js';
import { REFUGE, refugeTerrain } from './refuge.js';
import { CAMP_FIRE, CAMP_SPOTS } from './refugee-camp.js';
import { isUnwritten, PAGE_END, roadX, SHORE } from './road.js';
import { BRANCH } from './skills.js';
import { STOREHOUSE, STOREHOUSE_FOLK, STOREHOUSE_PLACE } from './storehouse.js';
import { TERRAIN } from './terrain.js';
import { closeOff, isWildwood, wildwoodPlace } from './wildwood.js';

export const FIELD = Object.freeze({ width: 128, height: REFUGE.bottom });
export const BORDER = Object.freeze({ left: 0, top: 0, right: FIELD.width, bottom: PAGE_END });
export const CAMPFIRE = Object.freeze({ x: 27.5, y: 31, light: 9 });

// The blank never comes this far west before the flight.
const EYE = Object.freeze({ x: 53, y: 12 });

const BLIGHT_START = 84;
const SOUTHERN_BLIGHT_START = 72;
const RUIN = Object.freeze([
  [58, 20], [59, 20], [60, 20], [62, 20], [63, 20], [58, 21], [58, 22], [63, 21], [63, 24], [58, 25], [59, 25], [62, 25], [63, 25],
]);
const TURRETS = Object.freeze([{ x: 34, y: 26.5 }, { x: 34, y: 34.5 }]);
const NESTS = Object.freeze([
  { x: 91, y: 22, health: 120, brood: 26, pace: 0.6, reward: { crossbow: 1, shield: 1, potion: 1, bomb: 3 } },
  { x: 97, y: 43, health: 280, brood: 90, pace: 0.2, brutes: 2, reward: { trident: 1, ring: 1, potion: 3, bomb: 5 } },
  { x: 113, y: 29, health: 2600, brood: 500, pace: 0.035, brutes: 6, reward: { crown: 1, potion: 5 } },
]);
const WAKING = Object.freeze({ x: roadX(94) - 1, y: 94 });
const FURNITURE = Object.freeze([
  ['bed', 15.5, 22.4], ['books', 17.4, 21.4, { words: ['moon', 'blightPanther', 'to', 'lantern'] }], ['table', 20.4, 23.2], ['candle', 20.4, 22.55],
  ['chair', 21.8, 23.8], ['barrel', 22.2, 21.5], ['crate', 15, 25.2], ['vase', 19.1, 21.4],
  ['crate', 24.8, 26.4, { holds: { hikingBoot: 1 } }], ['barrel', 25.7, 26.7], ['stump', 25.6, 31.8], ['stump', 29.3, 32.3],
  ['tent', 22.6, 33.5], ['sign', 32.2, 28.3, { words: ['warning', 'nest', 'blightRat', '→'] }], ['lantern', 19.6, 27.6], ['lantern', 36.2, 29],
  ['lantern', 36.2, 32.6], ['rock', 45.5, 22], ['rock', 46.8, 37], ['lantern', 61, 29], ['crate', 60.6, 22.2, { holds: { cloth: 2 } }],
  ['vase', 61.9, 21.6], ['grave', 77.4, 27, { words: ['fairMan', 'to', 'k'] }], ['grave', 78.8, 28.2, { words: ['fairWoman', 'to', 'e'] }],
  ['grave', 80.1, 26.6, { words: ['bone', 'dog', 'heart'] }], ['chest', 16.9, 24.6, { holds: { axe: 1, potion: 1, bomb: 2 } }],
  ['chest', 60.6, 23.6, { holds: { pickaxe: 1, beads: 1, potion: 2 } }], ['sign', 74.5, 28.6, { words: ['warning', 'nest', 'blightRat', 'blightSkull', '→'] }], ['rock', 88, 34],
  ['tent', WAKING.x - 1.9, WAKING.y - 0.7], ['books', WAKING.x - 0.9, WAKING.y + 1.1, { words: ['moon', 'tent', 'to', 'heart'] }], ['stump', WAKING.x + 1.6, WAKING.y + 0.9], ['lantern', WAKING.x + 2.2, WAKING.y - 1],
  ['crate', roadX(84) + 2.6, 84], ['vase', roadX(83) + 3.4, 83.2, { holds: { herb: 1 } }], ['grave', roadX(76) - 2.6, 76, { words: ['man', 'to', 'm'] }], ['sign', roadX(69) + 1.8, 69, { words: ['↑', 'bed', 'stew'] }],
  ['cart', 51.7, 55.4, { holds: { bow: 1, axe: 1 } }], ['crate', 52.9, 56.6], ['barrel', 53.3, 54.6], ['lantern', 47.3, 55.6],
  ['grave', 45.7, 44.4, { words: ['baldMan', 'heart', 'dog'] }],
]);
const CLEARINGS = Object.freeze([
  { x: 18, y: 23, radius: 8.5 }, { x: 18, y: 14, radius: 7.5 }, { x: 27, y: 31, radius: 8.5 }, { x: 36, y: 30.5, radius: 7 }, { x: 60.5, y: 23, radius: 5 },
  { x: 70.5, y: 44, radius: 14 }, { x: 21, y: 46, radius: 12 }, { x: WAKING.x, y: WAKING.y, radius: 4 }, { x: 51.4, y: 56.4, radius: 4.6 }, { x: 46, y: 44.6, radius: 3 }, { x: 69.5, y: 18, radius: 4 }, { ...EYE, radius: 4 }, { x: GATE.x, y: GATE.y, radius: 4.5 },
  ...NESTS.map(({ x, y }) => ({ x, y, radius: 5 })),
]);
const TRAILS = Object.freeze([{ x: 66.5, from: 31, to: 38 }, { x: 69.5, from: 17, to: 30 }, { x: 25.5, from: 32, to: 40 }]);
// Met only after the flight.
const CAMP_FOLK = Object.freeze([{ kind: 'cook' }, { kind: 'steward', greets: 4.8 }, { kind: 'mother' }, { kind: 'carter' }].map((person) => ({ ...person, ...CAMP_SPOTS.folk[person.kind], away: true })));
const INHABITANTS = Object.freeze([{ kind: 'elder', x: 24.9, y: 29.6, greets: 6 }, { kind: 'cow', ...COW_SPOT }, ...STOREHOUSE_FOLK, ...['mage', 'knight', 'gatekeeper'].map((kind) => ({ kind, x: GATE.x, y: GATE.y, away: true })), ...CAMP_FOLK]);

const STRANGERS = Object.freeze([{ kind: 'dog', x: 46.6, y: 45.4 }, { kind: 'cat', x: 17.6, y: 24.2 }]);
// The bull in the road is seen from afar, and one can go around it.
const PASS_PLACE = Object.freeze({
  name: 'pass', plan: { left: 85, top: 29, rows: ['...', '...', '...'] }, props: [], chambers: [],
  sentries: [{ kind: 'bull', route: [[86.5, 30.5]], facing: Math.PI, watch: 6, shout: 3 }],
});
const FIRE_BOOK_PLACE = Object.freeze({
  name: 'fireBook', plan: { left: 61, top: 22, rows: ['.'] }, room: 0, chambers: [], sentries: [],
  props: [{ kind: 'books', x: 61.9, y: 22.9, teaches: BRANCH.FIRE, words: ['fire', 'wand', 'bomb'] }],
});
const EYE_PLACE = Object.freeze({
  name: 'glassEye', plan: { left: 52, top: 11, rows: ['...', '...'] }, room: 0, chambers: [], sentries: [], props: [{ kind: 'glassEye', ...EYE }],
});
const GATE_PLACE = Object.freeze({
  name: 'gate', plan: { left: 11, top: 30, rows: Array.from({ length: 7 }, () => '.'.repeat(8)) }, room: 0, chambers: [], sentries: [], props: [],
});
const WILDWOOD_PLACE = wildwoodPlace({ ...BORDER, bottom: SHORE + 1 });
const STRAYS = Object.freeze([[50, 50], [49, 49], [50.6, 48.7], [49.6, 47.6]].map(([x, y]) => ({ kind: 'rat', route: [[x, y]], facing: Math.PI / 2, watch: 4.5, shout: 5 })));

export function createMap() {
  const grid = createGrid(FIELD.width, FIELD.height);
  const props = [
    ...placeProps(), ...RUIN.map(([column, row]) => tileAt('wall', { column, row }, { ruined: true })), ...wallsOf(HOUSE), ...TURRETS.map((spot) => ({ kind: 'turret', ...spot })),
    { kind: 'door', x: HOUSE.doorX + 0.5, y: HOUSE.bottom + 0.5 },
  ];
  for (let cell = 0; cell < grid.slow.length; cell += 1) {
    const { x, y } = cellCentre(grid, cell);
    if (terrainAt(x, y) === TERRAIN.WATER) grid.slow[cell] = 1;
  }
  eraseUnwritten(grid);
  closeOff(grid);
  return {
    ...FIELD, isErased: true, isWild: true, grid, party: [{ kind: 'hero', weapon: 'fists', ...WAKING }], strangers: STRANGERS, strays: STRAYS, props, nests: NESTS, folk: INHABITANTS, places: [OUTPOST_PLACE, CAVE_PLACE, STOREHOUSE_PLACE, PASS_PLACE, FARM_PLACE, FIRE_BOOK_PLACE, EYE_PLACE, GATE_PLACE, WILDWOOD_PLACE], fires: [CAMPFIRE, CAMP_FIRE], camp: { x: CAMPFIRE.x, y: CAMPFIRE.y + 2 }, begins: WAKING,
  };
}

export function openSpotNear(grid, x, y) {
  for (let ring = 0; ring < 12; ring += 1) {
    for (let turn = 0; turn < 8; turn += 1) {
      const spot = { x: x + Math.cos((turn * Math.PI) / 4) * ring * 0.5, y: y + Math.sin((turn * Math.PI) / 4) * ring * 0.5 };
      if (!isSolid(grid, spot.x, spot.y)) return spot;
    }
  }
  return { x, y };
}

export function landAt(y) {
  return y < PAGE_END ? BORDER : REFUGE;
}

export function terrainAt(x, y) {
  if (y >= PAGE_END) return refugeTerrain(x, y);
  if (y > SHORE && isUnwritten(x, y)) return TERRAIN.BLANK;
  if (insideHouse(x, y)) return TERRAIN.PLANK;
  if (isInside(CAVE, x, y)) return TERRAIN.CAVE;
  if (isInside(FARM, x, y)) return TERRAIN.FARM;
  const stream = Math.abs(x - streamX(y));
  if (stream < 2.6 && Math.abs(y - pathY(x)) < 1.25) return TERRAIN.PLANK;
  if (stream < 1.7 + noise(x * 0.8, y * 0.8) * 0.7) return TERRAIN.WATER;
  if (y > SHORE && onPath(x, y)) return TERRAIN.DIRT;
  if (blightAt(x, y) > 0) return TERRAIN.BLIGHT;
  if (isInside(OUTPOST, x, y) || isInside(STOREHOUSE, x, y) || onPath(x, y)) return TERRAIN.DIRT;
  return forestAt(x, y) > 0.5 ? TERRAIN.FOREST : TERRAIN.GRASS;
}

export function blightAt(x, y) {
  const ragged = (noise(x * 0.35, y * 0.35) - 0.5) * 9;
  return Math.min(1, Math.max((x - BLIGHT_START + ragged) / 7, (y - SOUTHERN_BLIGHT_START + ragged) / 34));
}

export function streamX(y) {
  return 40.5 + Math.sin((y - 10) * 0.22) * 1.6;
}

function placeProps() {
  return [...FURNITURE.map(([kind, x, y, contents]) => ({ kind, x, y, ...contents })), ...scatterPlants(BORDER, plantFor)];
}

function plantFor(x, y, roll) {
  if (isWildwood(x, y)) return null;
  const ground = terrainAt(x, y);
  const inClearing = CLEARINGS.some((spot) => Math.hypot(x - spot.x, y - spot.y) < spot.radius);
  if (ground === TERRAIN.BLIGHT) return !inClearing && roll < 0.1 ? 'deadTree' : null;
  if (ground !== TERRAIN.FOREST && ground !== TERRAIN.GRASS) return null;
  if (inClearing) return !insideHouse(x, y - 1) && !insideHouse(x, y + 0.5) && roll < 0.07 ? 'herb' : null;
  return wildPlant(ground, roll);
}

function forestAt(x, y) {
  const edge = y > SHORE ? 0 : Math.max(0, 1 - Math.min(x, y, SHORE - y) / 9);
  return edge * 0.55 + noise(x * 0.13 + 5, y * 0.13) * 0.7;
}

function pathY(x) {
  return 30.6 + Math.sin(x * 0.18) * 0.9;
}

function onPath(x, y) {
  const wobble = (noise(x * 1.3, y * 1.3) - 0.5) * 0.9;
  if (Math.hypot(x - CAMPFIRE.x, (y - CAMPFIRE.y) * 1.3) < 3.4 + wobble) return true;
  if (y > 31 && Math.abs(x - roadX(y)) < 0.9 + wobble) return true;
  if (x > HOUSE.doorX && Math.abs(y - pathY(x)) < 1 + wobble) return true;
  if (TRAILS.some((trail) => Math.abs(x - trail.x) < 0.9 + wobble && y > trail.from && y < trail.to)) return true;
  return Math.abs(x - HOUSE.doorX - 0.5) < 0.9 + wobble && y > HOUSE.bottom && y < 31.5;
}
