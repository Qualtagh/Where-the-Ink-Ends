import { isStanding } from './combat.js';
import { forEachNear, nearestOf } from './crowd.js';
import { heightOf } from './props.js';
import { isUsable } from './uses.js';

const BODY_LIFT = 0.5;
const FOE_REACH = 1;
const TALLEST = 4.5;
const SMALLEST_HALF_WIDTH = 0.5;
const CLICKABLE_HEIGHT = 0.9;
const PERSON_HEIGHT = 1.7;
const NEAR_HERO = 2.4;
const DANGER_REACH = 9;

export function foeAt(world, x, y) {
  return closest([...world.foes, ...world.nests].filter(isStanding), x, y + BODY_LIFT, (foe) => foe.size + FOE_REACH);
}

export function usableAt(world, x, y) {
  const person = world.folk.find((someone) => isOver(someone, PERSON_HEIGHT, x, y));
  return person ?? frontmost(world, x, y, isUsable);
}

export function usableNearHero(world) {
  const { x, y } = world.hero;
  const prop = nearestOf(world.propCrowd, x, y, NEAR_HERO, isUsable);
  const person = closest(world.folk, x, y, () => NEAR_HERO);
  if (!prop || !person) return prop ?? person;
  return Math.hypot(prop.x - x, prop.y - y) < Math.hypot(person.x - x, person.y - y) ? prop : person;
}

export function propAt(world, x, y) {
  return frontmost(world, x, y, () => true);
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

function frontmost(world, x, y, accept) {
  let front = null;
  forEachNear(world.propCrowd, x, y, TALLEST, (prop) => {
    if (accept(prop) && isOver(prop, heightOf(prop), x, y) && !(front?.y > prop.y)) front = prop;
  });
  return front;
}

function isOver(thing, height, x, y) {
  const drawnHeight = Math.max(1, height > 2 ? height * CLICKABLE_HEIGHT : height);
  return Math.abs(thing.x - x) < Math.max(SMALLEST_HALF_WIDTH, height * 0.2) && y < thing.y + 0.2 && y > thing.y - drawnHeight;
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
