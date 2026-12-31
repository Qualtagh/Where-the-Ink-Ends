import { hurt, isPeaceful, isStanding, sees } from './combat.js';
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
  return !isPerson(foe) || (!isPeaceful(world, foe) && isOnGround(groundOf(world, foe), member));
}

export function isWary(world, foe) {
  return world.party.some((member) => isStanding(member) && isQuarry(world, foe, member));
}

export function driveOffBeasts(world, warden, dt) {
  if (!isPerson(warden)) return false;
  const beast = beastToFight(world, warden);
  if (!beast) return false;
  warden.gait = 1;
  if (Math.hypot(beast.x - warden.x, beast.y - warden.y) > FOE_REACH + beast.size || !sees(world, warden, beast)) {
    travel(world, warden, beast, dt);
    faceAhead(warden);
    return true;
  }
  face(warden, beast);
  stand(world, warden, dt);
  if (warden.cooldown <= 0) strike(world, warden, beast);
  return true;
}

function beastToFight(world, warden) {
  const ground = groundOf(world, warden);
  const [[x, y]] = warden.post.route;
  const isTooNear = (beast) => (
    Math.hypot(beast.x - warden.x, beast.y - warden.y) < NEAR.warden && Math.hypot(beast.x - x, beast.y - y) < NEAR.post && sees(world, warden, beast)
  );
  return nearestOf(world.foeCrowd, warden.x, warden.y, HEARS_WITHIN, (other) => (
    FOES[other.kind] !== undefined && !isPerson(other) && isStanding(other) && (isOnGround(ground, other) || isTooNear(other))
  ));
}

function strike(world, warden, beast) {
  warden.cooldown = FOE_PAUSE;
  warden.swing = 0.18;
  world.events.push({ type: EVENT.SWING, attack: ATTACK.SLASH, x: warden.x, y: warden.y, angle: warden.aim });
  forEachNear(world.foeCrowd, warden.x, warden.y, RILED_WITHIN, (other) => { if (FOES[other.kind] && !isPerson(other)) other.rival = warden; });
  hurt(world, beast, warden.damage, HARM.CUT, warden);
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
