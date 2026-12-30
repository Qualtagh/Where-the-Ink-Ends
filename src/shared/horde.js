import { attack, isStanding } from './combat.js';
import { ATTACK, FOE_ORDER, FOE_PAUSE, FOE_REACH, FOES } from './kinds.js';
import { EVENT } from './commands.js';
import { nearestOf } from './crowd.js';
import { UNREACHED } from './flow.js';
import { cellAt } from './grid.js';
import { openSpotNear } from './map.js';
import { face, stand, walk, walkToward } from './motion.js';

export const LEASH = 34;
const WAKE_REACH = 10;
const PREY_REACH = 7;
const NEST_HEALTH = 60;
const FORGET_REACH = 2;

export function createNests(map) {
  return map.nests.map((nest, index) => ({
    ...nest, id: -1 - index, health: NEST_HEALTH, maxHealth: NEST_HEALTH, size: 0.8, left: nest.brood, untilNext: 0, awake: false, hurt: 0,
  }));
}

export function stirNest(world, nest, dt) {
  if (!isStanding(nest)) return;
  nest.hurt -= dt;
  const watched = world.party.some((member) => isStanding(member) && Math.hypot(member.x - nest.x, member.y - nest.y) < WAKE_REACH);
  if (watched && !nest.awake) {
    nest.awake = true;
    world.events.push({ type: EVENT.NEST_WOKE, nest });
  }
  if (!nest.awake) return;
  nest.untilNext -= dt;
  while (nest.untilNext <= 0 && nest.left > 0) {
    nest.untilNext += nest.pace;
    nest.left -= 1;
    hatch(world, nest);
  }
  if (nest.left === 0) nest.untilNext = 0;
}

export function calmNests(world) {
  for (const nest of world.nests) {
    if (!isStanding(nest)) continue;
    Object.assign(nest, { awake: false, left: nest.brood, untilNext: 0, health: nest.maxHealth });
  }
}

export function commandFoe(world, foe, dt) {
  const { nest } = foe;
  const lost = Math.hypot(foe.x - nest.x, foe.y - nest.y) > LEASH;
  const cost = world.partyFlow.costs[cellAt(world.map.grid, foe.x, foe.y)];
  if (lost) foe.homesick = true;
  if (foe.homesick || cost === UNREACHED) {
    goHome(world, foe, dt);
    return;
  }
  const prey = nearestOf(world.partyCrowd, foe.x, foe.y, PREY_REACH, isStanding);
  if (!prey) {
    walkToward(world, foe, world.hero, world.partyFlow, dt);
    foe.aim = Math.atan2(foe.vy, foe.vx);
    return;
  }
  face(foe, prey);
  if (Math.hypot(prey.x - foe.x, prey.y - foe.y) > FOE_REACH + foe.size) {
    walkToward(world, foe, prey, world.partyFlow, dt);
    return;
  }
  stand(world, foe, dt);
  if (foe.cooldown <= 0) attack(world, foe, foe.aim, prey);
}

function goHome(world, foe, dt) {
  const { nest } = foe;
  if (Math.hypot(foe.x - nest.x, foe.y - nest.y) < FORGET_REACH) {
    foe.gone = true;
    if (isStanding(nest)) nest.left += 1;
    return;
  }
  walk(world, foe, nest.x - foe.x, nest.y - foe.y, dt);
  foe.aim = Math.atan2(foe.vy, foe.vx);
}

function hatch(world, nest) {
  const kind = FOE_ORDER[world.nextId % FOE_ORDER.length];
  const angle = world.nextId * 2.4;
  const spot = openSpotNear(world.map.grid, nest.x + Math.cos(angle) * 1.8, nest.y + Math.sin(angle) * 1.4);
  const { health } = FOES[kind];
  world.foes.push({
    ...FOES[kind], ...spot, kind, id: world.nextId, nest, maxHealth: health, pause: FOE_PAUSE, attack: ATTACK.BITE,
    vx: 0, vy: 0, aim: Math.PI, cooldown: FOE_PAUSE, swing: 0, hurt: 0,
  });
  world.nextId += 1;
}
