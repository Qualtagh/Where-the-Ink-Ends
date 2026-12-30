import { hurt, isOffGuard, isStanding, sees } from './combat.js';
import { EVENT } from './commands.js';
import { forEachNear } from './crowd.js';
import { scatter } from './drops.js';
import { FOE_ORDER, FOE_PAUSE, FOE_REACH, FOES } from './kinds.js';
import { barrierAhead, UNREACHED } from './flow.js';
import { cellAt, cellCentre } from './grid.js';
import { openSpotNear } from './map.js';
import { face, stand, walk, walkAroundCorners, walkToward } from './motion.js';
import { hash } from './noise.js';
import { batter, solidPropAt } from './props.js';
import { keepWatch, returnToPost, standDown } from './watch.js';

export const CHASE_REACH = 60;
const WAKE_REACH = 10;
const VIGIL_SECONDS = 8;
const HATCHLING_INTEREST = 7;
const FORGET_REACH = 2;
const PROWL = 0.55;
const PROWL_SWAY = 0.7;
const FRIEND_REACH = 4;
const COURAGE_SECONDS = 0.6;
const TIMID_DISTANCE = 5.5;
const FLANK_FROM = 9;
const FLANK_UNTIL = 3.5;
const HERB_CHANCE = 0.035;
export const SLAM = Object.freeze({ from: 2.1, ahead: 1.1, reach: 1.9, windUp: 0.95, damage: 17, pause: 1.5 });
const CHARGE = Object.freeze({ from: 3, until: 7.5, brace: 0.5, seconds: 0.75, pace: 3.4, pause: 4, reach: 1.1 });

export function createNests(map) {
  return map.nests.map((nest, index) => ({
    ...nest, id: -1 - index, maxHealth: nest.health, size: 0.8, left: nest.brood, untilNext: 0, awake: false, provoked: false, vigil: 0, hurt: 0,
  }));
}

export function stirNest(world, nest, dt) {
  if (nest.closed) return;
  nest.hurt -= dt;
  const spent = nest.left === 0 && !world.foes.some((foe) => foe.nest === nest);
  if (!isStanding(nest) || spent) {
    closeNest(world, nest);
    return;
  }
  const watched = world.party.some((member) => isStanding(member) && Math.hypot(member.x - nest.x, member.y - nest.y) < WAKE_REACH);
  nest.vigil = watched || nest.provoked ? VIGIL_SECONDS : nest.vigil - dt;
  nest.provoked = false;
  if (nest.vigil > 0 && !nest.awake) world.events.push({ type: EVENT.NEST_WOKE, nest });
  nest.awake = nest.vigil > 0;
  if (!nest.awake) return;
  nest.untilNext -= dt;
  while (nest.untilNext <= 0 && nest.left > 0) {
    nest.untilNext += nest.pace;
    nest.left -= 1;
    hatch(world, nest);
  }
  if (nest.left === 0) nest.untilNext = 0;
}

export function calmFoes(world) {
  for (const { nest } of world.foes) if (nest) nest.left += 1;
  world.foes = world.foes.filter(({ post }) => post);
  world.foes.forEach(returnToPost);
  for (const nest of world.nests) {
    if (!nest.closed) Object.assign(nest, { awake: false, vigil: 0, untilNext: 0, health: nest.maxHealth });
  }
}

export function commandFoe(world, foe, dt) {
  if (isOffGuard(foe)) {
    keepWatch(world, foe, dt);
    return;
  }
  foe.gait = 1;
  if (foe.dazed > 0) {
    stand(world, foe, dt);
    return;
  }
  if (foe.slam > 0) {
    slam(world, foe, dt);
    return;
  }
  if (foe.charge > 0) {
    charge(world, foe, dt);
    return;
  }
  const prey = nearestPrey(world, foe);
  const distance = prey ? Math.hypot(prey.x - foe.x, prey.y - foe.y) : Infinity;
  const flow = chooseFlow(world, foe);
  const reachable = flow.costs[cellAt(world.map.grid, foe.x, foe.y)] !== UNREACHED;
  foe.interest = reachable && distance < foe.sight ? foe.patience : foe.interest - dt;
  if (!prey || foe.interest <= 0) {
    if (foe.post) standDown(foe);
    else prowlHome(world, foe, dt);
    return;
  }
  if (foe.slams && distance < SLAM.from && foe.cooldown <= 0) {
    face(foe, prey);
    foe.slam = SLAM.windUp;
    world.events.push({ type: EVENT.SLAM_BEGUN, foe });
    return;
  }
  if (distance < FOE_REACH + foe.size) {
    face(foe, prey);
    stand(world, foe, dt);
    if (foe.cooldown <= 0 && !foe.slams) bite(world, foe, prey);
    return;
  }
  if (foe.courage && distance < TIMID_DISTANCE && !hasCourage(world, foe, dt)) {
    walkAroundCorners(world, foe, foe.x - prey.x, foe.y - prey.y, dt);
    foe.aim = Math.atan2(foe.vy, foe.vx);
    return;
  }
  const barrier = flow.breaches ? barrierInReach(world, foe, flow) : null;
  if (barrier) {
    face(foe, barrier);
    stand(world, foe, dt);
    if (foe.cooldown <= 0) ram(world, foe, barrier);
    return;
  }
  if (foe.charges && foe.cooldown <= 0 && distance > CHARGE.from && distance < CHARGE.until && sees(world, foe, prey)) {
    face(foe, prey);
    foe.charge = CHARGE.brace + CHARGE.seconds;
    return;
  }
  walkToward(world, foe, foe.flanks ? flankSpot(foe, prey, distance) : prey, flow, dt);
  face(foe, prey);
}

function closeNest(world, nest) {
  nest.closed = true;
  nest.health = 0;
  world.events.push({ type: EVENT.NEST_FELL, nest });
  scatter(world, nest.x, nest.y, nest.reward);
}

function chooseFlow(world, foe) {
  const cell = cellAt(world.map.grid, foe.x, foe.y);
  return foe.breaches && world.breachFlow.costs[cell] < world.partyFlow.costs[cell] ? world.breachFlow : world.partyFlow;
}

function barrierInReach(world, foe, flow) {
  const { grid } = world.map;
  const cell = barrierAhead(grid, flow, foe.x, foe.y);
  if (cell === null) return null;
  const { x, y } = cellCentre(grid, cell);
  return Math.hypot(x - foe.x, y - foe.y) < FOE_REACH ? solidPropAt(world, cell) : null;
}

function bite(world, foe, prey) {
  lunge(world, foe);
  hurt(world, prey, foe.damage, undefined, foe);
}

function ram(world, foe, barrier) {
  lunge(world, foe);
  batter(world, barrier, foe.slams ? SLAM.damage : foe.damage);
}

function lunge(world, foe) {
  foe.cooldown = FOE_PAUSE;
  foe.swing = 0.18;
  world.events.push({ type: EVENT.SWING, attack: 'bite', x: foe.x, y: foe.y, angle: foe.aim });
}

function nearestPrey(world, foe) {
  let best = null;
  let bestDistance = Infinity;
  for (const member of world.party) {
    if (!isStanding(member) || isLit(world, member)) continue;
    const distance = Math.hypot(member.x - foe.x, member.y - foe.y);
    if (distance >= bestDistance) continue;
    best = member;
    bestDistance = distance;
  }
  return best;
}

function isLit(world, { x, y }) {
  return world.map.fires.some((fire) => Math.hypot(fire.x - x, fire.y - y) < fire.light);
}

function hasCourage(world, foe, dt) {
  foe.courageAge = (foe.courageAge ?? Infinity) + dt;
  if (foe.courageAge > COURAGE_SECONDS) {
    foe.courageAge = hash(foe.id, 1) * 0.2;
    let friends = -1;
    forEachNear(world.foeCrowd, foe.x, foe.y, FRIEND_REACH, () => { friends += 1; });
    foe.brave = friends >= foe.courage;
  }
  return foe.brave;
}

function charge(world, foe, dt) {
  foe.charge -= dt;
  if (foe.charge > CHARGE.seconds) {
    stand(world, foe, dt);
    return;
  }
  foe.gait = CHARGE.pace;
  walk(world, foe, Math.cos(foe.aim), Math.sin(foe.aim), dt);
  const prey = nearestPrey(world, foe);
  const hit = prey && Math.hypot(prey.x - foe.x, prey.y - foe.y) < CHARGE.reach;
  if (hit) bite(world, foe, prey);
  if (!hit && foe.charge > 0) return;
  foe.charge = 0;
  foe.cooldown = CHARGE.pause;
}

export function slamSpot({ x, y, aim }) {
  return { x: x + Math.cos(aim) * SLAM.ahead, y: y + Math.sin(aim) * SLAM.ahead };
}

function slam(world, foe, dt) {
  stand(world, foe, dt);
  foe.slam -= dt;
  if (foe.slam > 0) return;
  const { x, y } = slamSpot(foe);
  foe.slam = 0;
  foe.cooldown = SLAM.pause;
  world.events.push({ type: EVENT.SLAMMED, x, y });
  forEachNear(world.partyCrowd, x, y, SLAM.reach, (member) => hurt(world, member, SLAM.damage, undefined, foe));
  const near = [];
  forEachNear(world.propCrowd, x, y, SLAM.reach, (prop) => { if (prop.solid) near.push(prop); });
  for (const prop of near) if (prop.health > 0) batter(world, prop, SLAM.damage);
}

function flankSpot(foe, prey, distance) {
  if (distance > FLANK_FROM || distance < FLANK_UNTIL) return prey;
  const side = foe.id % 2 === 0 ? 1 : -1;
  const angle = Math.atan2(foe.y - prey.y, foe.x - prey.x) + side * 0.9;
  return { x: prey.x + Math.cos(angle) * distance * 0.75, y: prey.y + Math.sin(angle) * distance * 0.75 };
}

function prowlHome(world, foe, dt) {
  const { nest } = foe;
  if (Math.hypot(foe.x - nest.x, foe.y - nest.y) < FORGET_REACH) {
    foe.gone = true;
    if (!nest.closed) nest.left += 1;
    return;
  }
  foe.gait = PROWL;
  const heading = Math.atan2(nest.y - foe.y, nest.x - foe.x) + Math.sin(world.time * 0.7 + foe.id) * PROWL_SWAY;
  walkAroundCorners(world, foe, Math.cos(heading), Math.sin(heading), dt);
  foe.aim = Math.atan2(foe.vy, foe.vx);
}

export function dropLoot(world, foe) {
  if (FOES[foe.kind].loot) scatter(world, foe.x, foe.y, FOES[foe.kind].loot);
  if (hash(foe.id, 77) < HERB_CHANCE) scatter(world, foe.x, foe.y, { herb: 1 });
}

function hatch(world, nest) {
  const isBrute = nest.brutes > 0 && nest.left % Math.ceil(nest.brood / nest.brutes) === 0;
  const kind = isBrute ? 'bull' : FOE_ORDER[world.nextId % FOE_ORDER.length];
  const angle = world.nextId * 2.4;
  const spot = openSpotNear(world.map.grid, nest.x + Math.cos(angle) * 1.8, nest.y + Math.sin(angle) * 1.4);
  const { health, patience } = FOES[kind];
  world.foes.push({
    ...FOES[kind], ...spot, kind, id: world.nextId, nest, maxHealth: health, interest: Math.max(patience, HATCHLING_INTEREST),
    vx: 0, vy: 0, aim: Math.PI, cooldown: FOE_PAUSE, swing: 0, hurt: 0,
  });
  world.nextId += 1;
}
