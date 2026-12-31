import { attack, foeNear, isHostile, isStanding, LARGEST_FOE, sees } from './combat.js';
import { ORDER } from './commands.js';
import { forEachNear } from './crowd.js';
import { arrive, homeOf } from './flight.js';
import { pathToCool } from './flow.js';
import { isFleeing } from './gate.js';
import { coolLine } from './grid.js';
import { SLAM, slamSpot } from './horde.js';
import { WEAPONS } from './items.js';
import { isAnimal, TEMPER } from './kinds.js';
import { openSpotNear } from './map.js';
import { wear } from './materials.js';
import { face, faceAhead, fleeHeat, stand, travel, walkAroundCorners, walkToward } from './motion.js';
import { hash } from './noise.js';
import { girthOf, materialOf, PROP_KINDS } from './props.js';
import { roadX } from './road.js';
import { endSecondAction, readySecondAction, SECOND_PACE } from './second-action.js';
import { knows } from './skills.js';
import { isUsable, useThing } from './uses.js';
import { sneakPace } from './watch.js';
import { recover } from './wounds.js';

const POST_REACH = 7;
const REJOIN_REACH = 2.4;
const PROGRESS = 0.6;
const STALLED_SECONDS = 1.5;
const SECOND_SIGHT = 5;
const DODGE_MARGIN = 0.4;
const FOLLOW_RING = 2.2;
const SNEAK_RING = 1.3;
const STROLL = 0.45;
const CATCH_UP = 1.35;
const RUN = 1.45;
const CATCH_UP_RUNNING = 1.8;
const CATCH_UP_FROM = 4.5;
const STROLL_REACH = 5;
const PATROL_RING = 4;
const PATROL_TURN = 0.55;
const ROAM_REACH = 5.5;
const ROAM_SECONDS = 3.5;
const CLOSE_RANKS = 3;
const RALLY_REACH = 11;
const RALLY_SECONDS = 2.5;
const ATTACKER_REACH = 3;
const CROWD_REACH = 5;
const BREAK_AWAY = 2;
const RETREAT_STEP = 1;
const COVER_DISTANCE = 2.5;
const ARRIVED = 0.5;
const USE_REACH = 1.3;
const RESCUE_REACH = 18;
const REVIVE_REACH = 1.3;
const REVIVE_SECONDS = 2.5;
const REVIVED_SHARE = 0.5;
const REST_DELAY = 5;
const REST_RATE = 0.06;
const DANGER_REACH = 3.5;
const WAKE_DELAY = 3;
const WAKES_BEFORE_BLANK = 4;

export function commandHero(world, steering, dt) {
  const { hero } = world;
  hero.gait = isRunning(world) ? RUN : usualGait(world);
  if (!isStanding(hero)) {
    hero.order = { type: ORDER.FOLLOW };
    return;
  }
  if (steering.second) {
    readySecondAction(hero, dt);
    hero.gait *= SECOND_PACE;
  }
  moveHero(world, hero, steering, dt);
  if (steering.second) return;
  if (hero.guarding || hero.strain > 0) endSecondAction(world, hero, secondGoal(world, hero, steering));
  if (steering.autoAttack && !steering.attack && hero.order.type !== ORDER.STRIKE) attackNearest(world, hero);
}

// With a finger there is no aim, so the nearest foe is meant.
function secondGoal(world, hero, steering) {
  if (steering.aiming) return { x: steering.aimX, y: steering.aimY };
  return foeNear(world, hero.x, hero.y, Math.max(hero.reach, SECOND_SIGHT), isHostile) ?? { x: hero.x + Math.cos(hero.aim), y: hero.y + Math.sin(hero.aim) };
}

function moveHero(world, hero, steering, dt) {
  const steered = steering.moveX !== 0 || steering.moveY !== 0;
  const isAttacking = steering.attack && !steering.second;
  if (!steered && !isAttacking && !steering.second && pursueOwnGoal(world, hero, dt)) return;
  hero.order = { type: ORDER.FOLLOW };
  walkAroundCorners(world, hero, steering.moveX, steering.moveY, dt);
  if (steering.second) face(hero, secondGoal(world, hero, steering));
  else if (isAttacking) {
    const goal = { x: steering.aimX, y: steering.aimY };
    face(hero, goal);
    if (hero.cooldown <= 0) attack(world, hero, goal);
  } else if (steering.aiming) face(hero, { x: steering.aimX, y: steering.aimY });
  else if (steered) faceAhead(hero);
}

function attackNearest(world, hero) {
  const foe = foeNear(world, hero.x, hero.y, hero.reach + LARGEST_FOE, (other) => isHostile(other) && isWithinReach(world, hero, other));
  if (!foe) return;
  face(hero, foe);
  if (hero.cooldown <= 0) attack(world, hero, foe, foe);
}

function pursueOwnGoal(world, hero, dt) {
  const { type, target } = hero.order;
  if (type === ORDER.FETCH) return runErrand(world, hero, target, dt);
  if (type === ORDER.STRIKE) {
    if (!isStanding(target) || target.gone || !canHarm(hero, target)) return false;
    face(hero, target);
    if (closeIn(world, hero, target, dt)) return true;
    stand(world, hero, dt);
    if (hero.cooldown <= 0) attack(world, hero, target, target);
    return true;
  }
  if (type !== ORDER.GO || isJourneyOver(hero, dt)) return false;
  travel(world, hero, hero.order, dt);
  faceAhead(hero);
  return true;
}

export function commandCompanion(world, ally, slot, dt) {
  ally.gait = usualGait(world);
  if (fleeHeat(world, ally, dt) || dodge(world, ally, dt)) return;
  if (hasPost(ally) && isReleased(world.hero, ally)) ally.order = { type: ORDER.FOLLOW };
  const patient = fallenFriend(world, ally);
  if (patient) {
    goTo(world, ally, patient, REVIVE_REACH * 0.7, dt);
    return;
  }
  const threat = foeNear(world, ally.x, ally.y, CROWD_REACH, isHostile);
  if (threat && ally.health < ally.maxHealth * ally.retreatsAt) {
    takeCover(world, ally, threat, dt);
    return;
  }
  const foe = attackerOfFriend(world, ally) ?? chooseFoe(world, ally);
  if (foe) {
    fight(world, ally, foe, dt);
    return;
  }
  const spot = restingSpot(world, ally, slot);
  if (hasPost(ally)) {
    goTo(world, ally, spot, ARRIVED, dt);
    return;
  }
  if (world.sneaking) {
    goTo(world, ally, spot, ARRIVED, dt);
    return;
  }
  const calm = Math.hypot(world.hero.vx, world.hero.vy) < 1 && Math.hypot(world.hero.x - ally.x, world.hero.y - ally.y) < STROLL_REACH + 1.5;
  if (calm && ally.temper !== TEMPER.FOLLOW) ally.gait = STROLL;
  if (Math.hypot(world.hero.x - ally.x, world.hero.y - ally.y) > CATCH_UP_FROM) ally.gait = isRunning(world) ? CATCH_UP_RUNNING : CATCH_UP;
  goTo(world, ally, spot, ARRIVED, dt);
}

function dodge(world, ally, dt) {
  const brute = foeNear(world, ally.x, ally.y, SLAM.ahead + SLAM.reach + DODGE_MARGIN, (foe) => foe.slam > 0);
  if (!brute) return false;
  const { x, y } = slamSpot(brute);
  if (Math.hypot(ally.x - x, ally.y - y) > SLAM.reach + DODGE_MARGIN) return false;
  walkAroundCorners(world, ally, ally.x - x, ally.y - y, dt);
  return true;
}

function isRunning({ steering, sneaking }) {
  return steering.running && !sneaking;
}

function usualGait(world) {
  return world.sneaking ? sneakPace(world) : 1;
}

export function canHarm(actor, target) {
  return !PROP_KINDS[target.kind] || wear(materialOf(target), WEAPONS[actor.weapon].harm) > 0;
}

export function tendFallen(world, dt) {
  const { party } = world;
  for (const member of party) {
    if (isStanding(member)) continue;
    const helped = (isAnimal(member.kind) && knows(world, 'nineLives')) || party.some((other) => isStanding(other) && Math.hypot(other.x - member.x, other.y - member.y) < REVIVE_REACH);
    member.revival = helped ? member.revival + dt / REVIVE_SECONDS : Math.max(0, member.revival - dt / REVIVE_SECONDS);
    if (member.revival < 1) continue;
    member.health = member.maxHealth * REVIVED_SHARE;
    member.revival = 0;
  }
  if (party.some(isStanding)) {
    world.sinceDefeat = 0;
    return;
  }
  world.sinceDefeat += dt;
  if (world.sinceDefeat >= WAKE_DELAY) wakeUp(world);
}

export function rest(world, member, dt) {
  member.sinceHurt = member.hurt > 0 ? 0 : member.sinceHurt + dt;
  if (!isStanding(member)) return;
  recover(member, member.mends * dt);
  if (member.sinceHurt < REST_DELAY) return;
  recover(member, member.maxHealth * REST_RATE * dt);
}

export function findCamp(world) {
  const { hero, map } = world;
  if (!world.campFound) world.campFound = map.fires.some(({ x, y, light }) => Math.hypot(hero.x - x, hero.y - y) < light);
}

// Whoever falls before finding the camp wakes back on the road, ahead of the blank.
function wakingPlace(world) {
  const { campFound, front, map: { begins } } = world;
  if (campFound || !begins) return homeOf(world);
  const y = Math.min(begins.y, front - WAKES_BEFORE_BLANK);
  return { x: roadX(y), y };
}

function wakingSpot(world, slot) {
  const { x, y } = wakingPlace(world);
  return openSpotNear(world.map.grid, x + (slot - 2) * 1.3, y + (slot % 2) * 0.9);
}

function wakeUp(world) {
  if (isFleeing(world)) {
    arrive(world, true);
    return;
  }
  world.sinceDefeat = 0;
  world.party.forEach((member, slot) => {
    Object.assign(member, wakingSpot(world, slot), { health: member.maxHealth, wounds: 0, revival: 0, vx: 0, vy: 0 });
    member.order = { type: ORDER.FOLLOW };
  });
}

function hasPost({ order }) {
  return order.type === ORDER.STAY;
}

function isJourneyOver(member, dt) {
  const { order } = member;
  order.stalled += dt;
  if (Math.hypot(member.x - order.fromX, member.y - order.fromY) > PROGRESS) Object.assign(order, { stalled: 0, fromX: member.x, fromY: member.y });
  return Math.hypot(order.x - member.x, order.y - member.y) <= ARRIVED || order.stalled >= STALLED_SECONDS;
}

export function postAt({ x, y }) {
  return { type: ORDER.STAY, x, y, heroWasAway: false };
}

function isReleased(hero, { order }) {
  if (!isStanding(hero)) return false;
  const away = Math.hypot(hero.x - order.x, hero.y - order.y);
  order.heroWasAway ||= away > REJOIN_REACH;
  return order.heroWasAway && away <= REJOIN_REACH;
}

function runErrand(world, actor, thing, dt) {
  if (!isUsable(thing) || thing.health <= 0) return false;
  const distance = Math.hypot(thing.x - actor.x, thing.y - actor.y);
  if (distance > USE_REACH + (PROP_KINDS[thing.kind] ? girthOf(thing) : 0)) {
    travel(world, actor, thing, dt);
    faceAhead(actor);
    return true;
  }
  face(actor, thing);
  stand(world, actor, dt);
  useThing(world, thing);
  return false;
}

function fallenFriend(world, ally) {
  if (foeNear(world, ally.x, ally.y, DANGER_REACH, isHostile)) return null;
  return world.party.find((member) => !isStanding(member) && Math.hypot(member.x - ally.x, member.y - ally.y) < RESCUE_REACH);
}

function attackerOfFriend(world, ally) {
  let nearest = null;
  let nearestDistance = RALLY_REACH;
  for (const friend of world.party) {
    if (friend === ally || !isStanding(friend) || friend.sinceHurt > RALLY_SECONDS) continue;
    if (Math.hypot(friend.x - ally.x, friend.y - ally.y) > RALLY_REACH) continue;
    const foe = foeNear(world, friend.x, friend.y, ATTACKER_REACH, (other) => isHostile(other) && isPreyFor(ally, other));
    const distance = foe ? Math.hypot(foe.x - ally.x, foe.y - ally.y) : Infinity;
    if (distance >= nearestDistance) continue;
    nearest = foe;
    nearestDistance = distance;
  }
  return nearest;
}

function isPreyFor(ally, foe) {
  return !(foe.size > ally.biggestPrey);
}

function chooseFoe(world, ally) {
  const posted = hasPost(ally);
  const centre = posted ? ally.order : world.hero;
  const outnumbered = !posted && countFoes(world, ally) > ally.nerve;
  const limit = posted ? Math.max(POST_REACH, ally.reach) : outnumbered ? CLOSE_RANKS : ally.boldness;
  if (Math.hypot(ally.x - centre.x, ally.y - centre.y) > limit + BREAK_AWAY) return null;
  return foeNear(world, ally.x, ally.y, limit + BREAK_AWAY, (foe) => (
    isHostile(foe) && isPreyFor(ally, foe)
    && Math.hypot(foe.x - centre.x, foe.y - centre.y) < limit && sees(world, ally, foe)
  ));
}

function countFoes(world, ally) {
  let count = 0;
  forEachNear(world.foeCrowd, ally.x, ally.y, CROWD_REACH, () => { count += 1; });
  return count;
}

function isWithinReach(world, actor, foe) {
  const distance = Math.hypot(foe.x - actor.x, foe.y - actor.y);
  return distance <= actor.reach + (foe.solid ? girthOf(foe) : foe.size) && sees(world, actor, foe);
}

function closeIn(world, actor, foe, dt) {
  if (isWithinReach(world, actor, foe)) return false;
  if (!sees(world, actor, foe) || !coolLine(world.map.grid, actor.x, actor.y, foe.x, foe.y)) travel(world, actor, foe, dt);
  else walkAroundCorners(world, actor, foe.x - actor.x, foe.y - actor.y, dt);
  return true;
}

function fight(world, ally, foe, dt) {
  const distance = Math.hypot(foe.x - ally.x, foe.y - ally.y);
  face(ally, foe);
  if (closeIn(world, ally, foe, dt)) return;
  if (ally.cooldown <= 0) {
    stand(world, ally, dt);
    attack(world, ally, foe, foe);
  } else if (distance < ally.comfort && !PROP_KINDS[foe.kind] && hasCoolRetreat(world, ally, foe, distance)) {
    walkAroundCorners(world, ally, ally.x - foe.x, ally.y - foe.y, dt);
    face(ally, foe);
  } else stand(world, ally, dt);
}

function hasCoolRetreat(world, ally, foe, distance) {
  const share = RETREAT_STEP / Math.max(distance, 0.01);
  return coolLine(world.map.grid, ally.x, ally.y, ally.x + (ally.x - foe.x) * share, ally.y + (ally.y - foe.y) * share);
}

function takeCover(world, ally, threat, dt) {
  const { hero } = world;
  const angle = Math.atan2(hero.y - threat.y, hero.x - threat.x);
  goTo(world, ally, { x: hero.x + Math.cos(angle) * COVER_DISTANCE, y: hero.y + Math.sin(angle) * COVER_DISTANCE }, ARRIVED, dt);
  if (ally.cooldown <= 0 && Math.hypot(threat.x - ally.x, threat.y - ally.y) < ally.reach) attack(world, ally, threat, threat);
}

function restingSpot(world, ally, slot) {
  if (hasPost(ally)) return ally.order;
  const { hero } = world;
  if (world.sneaking) return ringSpot(hero, slot, SNEAK_RING);
  if (ally.temper === TEMPER.PATROL) return around(world, world.time * PATROL_TURN, PATROL_RING);
  if (ally.temper === TEMPER.ROAM) {
    const turn = Math.floor(world.time / ROAM_SECONDS);
    return around(world, hash(turn, slot) * Math.PI * 2, 1.5 + hash(slot, turn) * (ROAM_REACH - 1.5));
  }
  return ringSpot(hero, slot, FOLLOW_RING);
}

function ringSpot(hero, slot, radius) {
  const angle = slot * 1.7 + 2.2;
  return { x: hero.x + Math.cos(angle) * radius, y: hero.y + Math.sin(angle) * radius * 0.8 };
}

function around(world, angle, distance) {
  const { hero, map } = world;
  return openSpotNear(map.grid, hero.x + Math.cos(angle) * distance, hero.y + Math.sin(angle) * distance * 0.8);
}

function goTo(world, ally, goal, near, dt) {
  const spot = pathToCool(world.map.grid, goal.x, goal.y).at(-1) ?? goal;
  if (Math.hypot(spot.x - ally.x, spot.y - ally.y) < near) {
    stand(world, ally, dt);
    return;
  }
  if (hasPost(ally)) travel(world, ally, spot, dt);
  else walkToward(world, ally, spot, world.heroFlow, dt);
  if (Math.hypot(ally.vx, ally.vy) > 0.5) faceAhead(ally);
}
