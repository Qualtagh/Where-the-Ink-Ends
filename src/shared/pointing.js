import { isStanding } from './combat.js';
import { nearestOf } from './crowd.js';
import { isUsable } from './uses.js';

const BODY_LIFT = 0.5;
const FOE_REACH = 1;
const THING_REACH = 0.9;
const NEAR_HERO = 2.4;
const DANGER_REACH = 9;

export function foeAt(world, x, y) {
  return closest([...world.foes, ...world.nests].filter(isStanding), x, y + BODY_LIFT, (foe) => foe.size + FOE_REACH);
}

export function usableAt(world, x, y) {
  return nearestUsable(world, x, y + BODY_LIFT, THING_REACH);
}

export function usableNearHero(world) {
  return nearestUsable(world, world.hero.x, world.hero.y, NEAR_HERO);
}

export function propAt(world, x, y) {
  return nearestOf(world.propCrowd, x, y + BODY_LIFT, THING_REACH);
}

export function memberAt(world, x, y) {
  return closest(world.party, x, y + BODY_LIFT, () => FOE_REACH);
}

export function inDanger(world) {
  const { hero } = world;
  return [...world.foes, ...world.nests].some((foe) => (
    isStanding(foe) && foe.awake !== false && Math.hypot(foe.x - hero.x, foe.y - hero.y) < DANGER_REACH
  ));
}

function nearestUsable(world, x, y, reach) {
  const prop = nearestOf(world.propCrowd, x, y, reach, isUsable);
  const person = closest(world.folk, x, y, () => reach);
  if (!prop || !person) return prop ?? person;
  return Math.hypot(prop.x - x, prop.y - y) < Math.hypot(person.x - x, person.y - y) ? prop : person;
}

function closest(bodies, x, y, reachOf) {
  let best = null;
  let bestDistance = Infinity;
  for (const body of bodies) {
    const distance = Math.hypot(body.x - x, body.y - y);
    if (distance >= bestDistance || distance > reachOf(body)) continue;
    best = body;
    bestDistance = distance;
  }
  return best;
}
