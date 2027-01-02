import { isPeaceful, isStanding } from './combat.js';
import { forEachNear, nearestOf } from './crowd.js';
import { OFFERS } from './exchange.js';
import { canHarm, heightOf, PROP_KINDS, propNear, USE } from './props.js';
import { friendsOf } from './players.js';
import { isUsable } from './uses.js';

const BODY_LIFT = 0.5;
const FOE_REACH = 1;
const TALLEST = 4.5;
const SMALLEST_HALF_WIDTH = 0.5;
const CLICKABLE_HEIGHT = 0.9;
const PERSON_HEIGHT = 1.7;
const NEAR_HERO = 2.4;
const USABLE_MARGIN = 0.45;
const FOOT_REACH = 0.8;
const DANGER_REACH = 9;

function peopleOf(world, player) {
  return [...(player ? heroesOfFriends(world, player) : []), ...world.folk, ...world.hearths, ...world.strangers, ...world.foes.filter((foe) => isPeaceful(world, foe))].filter(isUsable);
}

function heroesOfFriends(world, player) {
  return friendsOf(world, player).map(({ hero }) => hero);
}

export function foeAt(world, x, y) {
  return closest([...world.foes, ...world.nests].filter((foe) => isStanding(foe) && !isPeaceful(world, foe)), x, y + BODY_LIFT, (foe) => foe.size + FOE_REACH);
}

// The heroes of others are found only for a player.
export function usableAt(world, x, y, player = null) {
  let best = null;
  let bestDistance = Infinity;
  const consider = (thing, height) => {
    const distance = Math.hypot(thing.x - x, thing.y - height / 2 - y);
    if (distance >= bestDistance || !isOver(thing, height, x, y, USABLE_MARGIN)) return;
    best = thing;
    bestDistance = distance;
  };
  for (const person of peopleOf(world, player)) consider(person, PERSON_HEIGHT);
  forEachNear(world.propCrowd, x, y, TALLEST, (prop) => { if (isUsable(prop)) consider(prop, heightOf(prop)); });
  return best;
}

export function usablesNear(world, x, y, reach, player = null) {
  const found = peopleOf(world, player).filter((person) => Math.hypot(person.x - x, person.y - y) < reach);
  forEachNear(world.propCrowd, x, y, reach, (prop) => { if (isUsable(prop)) found.push(prop); });
  return found;
}

// Friends walk along and are always near, so they come last.
export function usableNearHero(world, { x, y, player }) {
  const prop = nearestOf(world.propCrowd, x, y, NEAR_HERO, (thing) => isUsable(thing) && !isCover(thing));
  const person = closest(peopleOf(world), x, y, () => NEAR_HERO);
  if (!prop && !person) return closest(heroesOfFriends(world, player).filter(isUsable), x, y, () => NEAR_HERO);
  if (!prop || !person) return prop ?? person;
  return Math.hypot(prop.x - x, prop.y - y) < Math.hypot(person.x - x, person.y - y) ? prop : person;
}

export function obstacleAt(world, x, y) {
  return nearestOf(world.propCrowd, x, y + BODY_LIFT, FOOT_REACH, (prop) => prop.solid && !prop.unseen);
}

// What the weapon in hand cannot harm is not worth a swing, unless something breakable stands in the same spot.
export function isBeyondHarm(world, hero, x, y) {
  if (propNear(world, x, y + BODY_LIFT, FOOT_REACH, (prop) => !prop.unseen && canHarm(hero, prop))) return false;
  if (obstacleAt(world, x, y)) return true;
  let isOnObstacle = false;
  forEachNear(world.propCrowd, x, y, TALLEST, (prop) => { isOnObstacle ||= prop.solid && !prop.unseen && isOver(prop, heightOf(prop), x, y); });
  return isOnObstacle;
}

export function isCover({ kind }) {
  return PROP_KINDS[kind]?.hides === true;
}

// Lying down, trading, giving or crafting is no business for a fight, and a sweep through the wheat is meant for the foe in it.
export function isLeftForPeace(thing) {
  return thing.player !== undefined || OFFERS[thing.kind] !== undefined || PROP_KINDS[thing.kind]?.use === USE.SLEEP || isCover(thing);
}

export function inDanger(world, hero) {
  return [...world.foes, ...world.nests].some((foe) => (
    isStanding(foe) && foe.awake !== false && Math.hypot(foe.x - hero.x, foe.y - hero.y) < DANGER_REACH
  ));
}

function isOver(thing, height, x, y, margin = 0) {
  const drawnHeight = Math.max(1, height > 2 ? height * CLICKABLE_HEIGHT : height);
  return Math.abs(thing.x - x) < Math.max(SMALLEST_HALF_WIDTH, height * 0.2) + margin
    && y < thing.y + 0.2 + margin && y > thing.y - drawnHeight - margin;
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
