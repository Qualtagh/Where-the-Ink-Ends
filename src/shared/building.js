import { isStanding } from './combat.js';
import { isBlank } from './erasure.js';
import { cellAt, cellsWithin } from './grid.js';
import { ITEMS, take } from './items.js';
import { tileAt } from './plan.js';
import { BRANCH, knows, openBranch } from './skills.js';
import { addProp, mendProp, propNear, removeProp } from './props.js';

export const BUILD_REACH = 5;
const TILE_REACH = 0.75;
const UNDERGROWTH = 'fern';
const ELBOW_ROOM = 0.25;

export function tileUnder({ x, y }) {
  return { column: Math.floor(x), row: Math.floor(y) };
}

export function canBuild(world, item, spot) {
  const place = tileAt(item, tileUnder(spot));
  const { hero } = world;
  if (!world.bag[item] || !isStanding(hero) || Math.hypot(place.x - hero.x, place.y - hero.y) > BUILD_REACH) return false;
  return damagedAt(world, place) !== undefined || isFree(world, place);
}

export function build(world, item, spot) {
  if (!ITEMS[item].built || !canBuild(world, item, spot)) return;
  const place = tileAt(item, tileUnder(spot));
  take(world.bag, item);
  openBranch(world, BRANCH.HANDS);
  const damaged = damagedAt(world, place);
  if (damaged) {
    mendProp(world, damaged);
    return;
  }
  for (const prop of undergrowthOn(world, place)) removeProp(world, prop, null);
  addProp(world, { ...place, sturdy: knows(world, 'sturdiness') });
}

function undergrowthOn(world, place) {
  return [...world.props.values()].filter((prop) => prop.kind === UNDERGROWTH && isOnTile(prop, place));
}

function damagedAt(world, { kind, x, y }) {
  return propNear(world, x, y, 0.1, (prop) => prop.kind === kind && prop.health < prop.maxHealth) ?? undefined;
}

function isFree(world, place) {
  const { x, y } = place;
  const { grid } = world.map;
  if (x < 0 || y < 0 || x > grid.width || y > grid.height || isBlank(grid, x, y) || grid.slow[cellAt(grid, x, y)] === 1) return false;
  if (cellsWithin(grid, x - 0.5, y - 0.5, x + 0.5, y + 0.5).some((cell) => grid.solid[cell] !== 0)) return false;
  if (propNear(world, x, y, TILE_REACH, (prop) => prop.kind !== UNDERGROWTH && isOnTile(prop, place))) return false;
  const bodies = [...world.party, ...world.strangers, ...world.folk, ...world.foes];
  return !bodies.some((body) => isOnTile(body, place, ELBOW_ROOM));
}

function isOnTile(thing, { x, y }, margin = 0) {
  return Math.abs(thing.x - x) < 0.5 + margin && Math.abs(thing.y - y) < 0.5 + margin;
}
