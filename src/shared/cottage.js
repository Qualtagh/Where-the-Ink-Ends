import { COTTAGE, outlineOf, wallsOf } from './houses.js';
import { noise } from './noise.js';
import { MARK } from './plan.js';
import { scatterPlants, wildPlant } from './plants.js';
import { propNear } from './props.js';
import { refugeTerrain } from './refuge.js';
import { TERRAIN } from './terrain.js';
import { isWildwood } from './wildwood.js';

// A woodcutter's cottage in the thick of the forest behind the pond, empty for years. No sign or path leads to it.
const WOOD = Object.freeze({ x: 10.5, y: 176, radius: 12, ragged: 2 });
const AREA = Object.freeze({ left: 0, top: 163, right: 24, bottom: 186 });
// Trees stand closer here than elsewhere in the forest.
const THICKNESS = 0.8;
const YARD = Object.freeze({ around: 1.2, before: 3.5 });
const GAPS = Object.freeze([[7, 175], [7, 176], [11, 173], [13, 174], [13, 177], [8, 178]]);
const HUNG_IN_WALLS = Object.freeze(['wall', 'door']);

export const COTTAGE_DOORSTEP = Object.freeze({ x: COTTAGE.doorX + 0.5, y: COTTAGE.bottom + 1.8 });

const FURNITURE = Object.freeze([
  ['table', 11.6, 175.1], ['chair', 10.3, 175.4], ['books', 12.4, 176.6, { words: ['oak', 'pine', 'to', 'wood'] }],
  ['chest', 8.6, 174.7, { holds: { axe: 1, pickaxe: 1 } }], ['fern', 8.2, 176.3], ['fern', 11.3, 173.7], ['fern', 8.6, 178.3], ['mushroom', 9.1, 177.5],
  ['fern', 13.5, 177.6], ['fern', 6.6, 176.8], ['fern', 14.5, 175.6], ['stump', 7.2, 180.2], ['stump', 13.4, 180.4], ['crate', 12.4, 179.6],
  ['rock', 15.6, 177.6], ['rock', 5.9, 175.2], ['rock', 14.9, 180],
]);

export function isInCottageWood(x, y) {
  return Math.hypot(x - WOOD.x, y - WOOD.y) < WOOD.radius - noise(x * 0.5, y * 0.5) * WOOD.ragged;
}

// The home of the party once no gap is left in the walls and a door hangs in one of them.
export function isCottageWhole(world) {
  const parts = outlineOf(COTTAGE).map(({ column, row }) => propNear(world, column + 0.5, row + 0.5, 0.1, ({ kind }) => HUNG_IN_WALLS.includes(kind))?.kind);
  return parts.every(Boolean) && parts.includes('door');
}

function isInYard(x, y) {
  const { left, top, right, bottom } = COTTAGE;
  return x > left - YARD.around && x < right + 1 + YARD.around && y > top - YARD.around && y < bottom + 1 + YARD.before;
}

function plantFor(x, y, roll) {
  return isOnGround(x, y) && !isInYard(x, y) && refugeTerrain(x, y) === TERRAIN.FOREST ? wildPlant(TERRAIN.FOREST, roll * THICKNESS) : null;
}

function isOnGround(x, y) {
  return isInCottageWood(x, y) && ![-1, 1].some((down) => [-1, 1].some((across) => isWildwood(x + across, y + down)));
}

function planOf({ left, top, right, bottom }) {
  const rows = Array.from({ length: bottom - top }, (_, down) => (
    Array.from({ length: right - left }, (__, across) => (isOnGround(left + across + 0.5, top + down + 0.5) ? MARK.TILE : MARK.OUTSIDE)).join('')
  ));
  return { left, top, rows };
}

export function createCottagePlace() {
  const isGap = ({ column, row }) => GAPS.some(([x, y]) => x === column && y === row);
  return {
    name: 'cottage', plan: planOf(AREA), room: 0, chambers: [], sentries: [],
    props: [
      ...wallsOf(COTTAGE).filter((tile) => !isGap(tile)), ...scatterPlants(AREA, plantFor),
      ...FURNITURE.map(([kind, x, y, contents]) => ({ kind, x, y, ...contents })),
    ],
  };
}
