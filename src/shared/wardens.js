import { hurt, isPeaceful, isStanding, LARGEST_FOE, sees } from './combat.js';
import { EVENT } from './commands.js';
import { forEachNear, nearestOf } from './crowd.js';
import { ATTACK } from './items.js';
import { FOE_PAUSE, FOE_REACH, FOES } from './kinds.js';
import { HARM } from './materials.js';
import { face, faceAhead, stand, travel, walkToward } from './motion.js';
import { hasTileWithin, isInside } from './plan.js';

const POST_MARGIN = 2;
const HEARS_WITHIN = 14;
const NEAR = Object.freeze({ warden: 6, post: 12 });
const RILED_WITHIN = 3;
const RIVAL_REACH = 4;

function isPerson({ kind }) {
  return FOES[kind]?.people === true;
}

function groundOf(world, { post: { route: [[x, y]] } }) {
  return world.map.places.find(({ plan, sentries }) => plan && sentries.length > 0 && hasTileWithin(plan, { x, y }, POST_MARGIN))?.plan;
}

function isOnGround(ground, { x, y }) {
  return ground !== undefined && isInside(ground, x, y);
}

// People with a grudge go for whoever enters the place they guard, and leave others alone.
export function isQuarry(world, foe, member) {
  return !isPeaceful(world, foe) && (!isPerson(foe) || isOnGround(groundOf(world, foe), member));
}

export function isWary(world, foe) {
  return world.party.some((member) => isStanding(member) && isQuarry(world, foe, member));
}

export function driveOffBeasts(world, warden, dt) {
  if (!isPerson(warden)) return false;
  const beast = beastToFight(world, warden);
  if (!beast) return false;
  warden.gait = 1;
  fightBeast(world, warden, beast, dt);
  return true;
}

export function fightBeast(world, fighter, beast, dt) {
  if (!isInReach(world, fighter, beast)) {
    travel(world, fighter, beast, dt);
    faceAhead(fighter);
    return;
  }
  face(fighter, beast);
  stand(world, fighter, dt);
  if (fighter.cooldown <= 0) strike(world, fighter, beast);
}

export function strikeInPassing(world, fighter) {
  if (fighter.cooldown > 0) return;
  const beast = nearestOf(world.foeCrowd, fighter.x, fighter.y, reachOf(fighter) + LARGEST_FOE, (other) => isBeast(other) && isInReach(world, fighter, other));
  if (!beast) return;
  face(fighter, beast);
  strike(world, fighter, beast);
}

export function isBeast(foe) {
  return FOES[foe.kind] !== undefined && !FOES[foe.kind].gentle && !isPerson(foe) && isStanding(foe);
}

function reachOf({ reach = FOE_REACH }) {
  return reach;
}

function isInReach(world, fighter, beast) {
  return Math.hypot(beast.x - fighter.x, beast.y - fighter.y) <= reachOf(fighter) + beast.size && sees(world, fighter, beast);
}

function beastToFight(world, warden) {
  const ground = groundOf(world, warden);
  const [[x, y]] = warden.post.route;
  const isTooNear = (beast) => (
    Math.hypot(beast.x - warden.x, beast.y - warden.y) < NEAR.warden && Math.hypot(beast.x - x, beast.y - y) < NEAR.post && sees(world, warden, beast)
  );
  return nearestOf(world.foeCrowd, warden.x, warden.y, HEARS_WITHIN, (other) => (
    isBeast(other) && (isOnGround(ground, other) || isTooNear(other))
  ));
}

function strike(world, fighter, beast) {
  const { pause = FOE_PAUSE, x, y, aim: angle, reach } = fighter;
  fighter.cooldown = pause;
  fighter.swing = 0.18;
  world.events.push({ type: EVENT.SWING, attack: ATTACK.SLASH, x, y, angle, reach });
  forEachNear(world.foeCrowd, x, y, RILED_WITHIN, (other) => { if (isBeast(other)) other.rival = fighter; });
  hurt(world, beast, fighter.damage, HARM.CUT, fighter);
}

// A beast turns on the guard who fights it or its pack.
export function fightRival(world, beast, attack, dt) {
  const { rival } = beast;
  if (!rival) return false;
  const distance = Math.hypot(rival.x - beast.x, rival.y - beast.y);
  if (!isStanding(rival) || distance > RIVAL_REACH) {
    delete beast.rival;
    return false;
  }
  beast.gait = 1;
  if (distance < FOE_REACH + beast.size && sees(world, beast, rival)) {
    stand(world, beast, dt);
    face(beast, rival);
    if (beast.cooldown <= 0) attack(world, beast, rival);
  } else {
    walkToward(world, beast, rival, world.chaseFlow, dt);
    face(beast, rival);
  }
  return true;
}
