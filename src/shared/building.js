import { isStanding } from './combat.js';
import { CELL, cellAt, cellsWithin, isBlank } from './grid.js';
import { ITEMS, take } from './items.js';
import { tileAt } from './plan.js';
import { BRANCH, knows, openBranch } from './skills.js';
import { addProp, girthOf, mendProp, propNear, removeProp } from './props.js';

export const BUILD_REACH = 5;
const HALF_TILE = 0.5;
const WIDEST_NEIGHBOUR = 1.5;
const UNDERGROWTH = 'fern';
const ELBOW_ROOM = 0.25;

export function tileUnder({ x, y }) {
  return { column: Math.floor(x), row: Math.floor(y) };
}

export function canBuild(world, player, item, spot) {
  const place = tileAt(item, tileUnder(spot));
  const { hero, bag } = player;
  if (!bag[item] || !isStanding(hero) || Math.hypot(place.x - hero.x, place.y - hero.y) > BUILD_REACH) return false;
  return damagedAt(world, place) !== undefined || isFree(world, place);
}

export function build(world, player, item, spot) {
  if (!ITEMS[item].built || !canBuild(world, player, item, spot)) return;
  const place = tileAt(item, tileUnder(spot));
  take(player.bag, item);
  openBranch(player, BRANCH.HANDS);
  const damaged = damagedAt(world, place);
  if (damaged) {
    mendProp(world, damaged);
    return;
  }
  for (const prop of undergrowthOn(world, place)) removeProp(world, prop, null);
  addProp(world, { ...place, sturdy: knows(player, 'sturdiness') });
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
  if (cellsWithin(grid, x - halfWidthOf(place), y - HALF_TILE, x + halfWidthOf(place), y + HALF_TILE).some((cell) => grid.solid[cell] !== 0)) return false;
  if (propNear(world, x, y, WIDEST_NEIGHBOUR, (prop) => prop.kind !== UNDERGROWTH && isOnTile(prop, place))) return false;
  const bodies = [...world.party, ...world.strangers, ...world.folk, ...world.foes];
  return !bodies.some((body) => isOnTile(body, place, ELBOW_ROOM));
}

function isOnTile(thing, place, margin = 0) {
  return Math.abs(thing.x - place.x) < halfWidthOf(place) + margin && Math.abs(thing.y - place.y) < HALF_TILE + margin;
}

function halfWidthOf(place) {
  return Math.ceil(girthOf(place) / CELL) * CELL;
}
