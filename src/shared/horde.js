import { hurt, isHostile, isOffGuard, isStanding, sees } from './combat.js';
import { EVENT } from './commands.js';
import { forEachNear } from './crowd.js';
import { scatter } from './drops.js';
import { AFTER_DARK, FOE_ORDER, FOE_PAUSE, FOE_REACH, FOES } from './kinds.js';
import { barrierAhead, UNREACHED } from './flow.js';
import { firesOf } from './gate.js';
import { cellAt, cellCentre } from './grid.js';
import { HARM } from './materials.js';
import { isInFirelight, isLitBy, lightsAround } from './light.js';
import { isHaven, isRoamer } from './night.js';
import { openSpotNear } from './map.js';
import { face, faceAhead, stand, travel, walk, walkAroundCorners, walkToward } from './motion.js';
import { hash } from './noise.js';
import { pushTideBack } from './tide.js';
import { nearestHero } from './players.js';
import { batter, solidPropAt } from './props.js';
import { gainInsight, INSIGHT } from './skills.js';
import { isGiftWanted } from './strangers.js';
import { findsParty, hasReachedSpot, isLost, keepTrail, lookOverPlaces, pickUpTrail } from './search.js';
import { keepWatch, lookAbout, returnToPost, standDown } from './watch.js';
import { fightRival, isQuarry } from './wardens.js';

export const CHASE_REACH = 60;
const WAKE_REACH = 10;
const VIGIL_SECONDS = 8;
const HATCHLING_INTEREST = 7;
const FORGET_REACH = 2;
const PROWL = 0.55;
const PROWL_SWAY = 0.7;
const FRIEND_REACH = 4;
const COURAGE_SECONDS = 0.6;
// A timid foe backs off from near to far, and comes no closer than calm.
const TIMID = Object.freeze({ near: 5.5, far: 7.5, calm: 8 });
const FLANK_FROM = 9;
const FLANK_UNTIL = 3.5;
const LURK = Object.freeze({ distance: 7.5, gone: 26 });
const FLUTTER = Object.freeze({ width: 1.8, rate: 5 });
const RAIDER_SIGHT = 4;
const RIM = 1;
const HERB_CHANCE = 0.035;
export const SLAM = Object.freeze({ from: 2.1, ahead: 1.1, reach: 1.9, windUp: 0.95, damage: 26, pause: 1.5 });
const CHARGE = Object.freeze({ from: 3, until: 7.5, brace: 0.5, seconds: 0.75, pace: 3.4, pause: 4, reach: 1.1, force: 2.2 });

export function createNests(map) {
  return map.nests.map((nest, index) => ({
    ...nest, id: -1 - index, maxHealth: nest.health, size: 0.8, left: nest.brood, untilNext: 0, awake: false, provoked: false, vigil: 0, hurt: 0,
  }));
}

export function stirNest(world, nest, dt) {
  if (nest.closed || nest.blanked) return;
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
  if (foe.flees) return;
  if (!isBusy(foe) && fightRival(world, foe, foe.slams ? beginSlam : bite, dt)) return;
  if (isOffGuard(foe) && !isBusy(foe)) {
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
  if (foe.provoked || foe.storms) pickUpTrail(world, nearestHero(world, foe));
  const finds = findsParty(world, foe);
  const lost = isLost(world);
  const prey = lost ? null : nearestPrey(world, foe);
  const distance = prey ? Math.hypot(prey.x - foe.x, prey.y - foe.y) : Infinity;
  const flow = chooseFlow(world, foe);
  const reachable = flow.costs[cellAt(world.map.grid, foe.x, foe.y)] !== UNREACHED;
  const isSure = prey && isQuarry(world, foe, prey) && reachable && distance < foe.sight && (finds || foe.interest > 0);
  foe.interest = isSure || foe.provoked || foe.storms ? foe.patience : foe.interest - dt;
  foe.provoked = false;
  if (foe.raids && raidBeacon(world, foe, distance, dt)) return;
  if (lost && foe.interest > 0 && !(isRoamer(foe) && !world.night) && !(foe.shuns && isShunned(world, world.trail.spot))) {
    search(world, foe, flow, dt);
    return;
  }
  if (!prey && foe.interest > 0 && !isRoamer(foe)) {
    waitAtRim(world, foe, nearestMember(world, foe, () => true), flow, dt);
    return;
  }
  if (!prey || foe.interest <= 0 || (isRoamer(foe) && !world.night)) {
    if (foe.post) standDown(foe);
    else if (isRoamer(foe)) roam(world, foe, dt);
    else prowlHome(world, foe, dt);
    return;
  }
  if (foe.slams && distance < SLAM.from && foe.cooldown <= 0 && sees(world, foe, prey)) {
    face(foe, prey);
    beginSlam(world, foe);
    return;
  }
  if (distance < FOE_REACH + foe.size && sees(world, foe, prey)) {
    face(foe, prey);
    stand(world, foe, dt);
    if (foe.cooldown <= 0 && !foe.slams) bite(world, foe, prey);
    return;
  }
  if (foe.courage && !foe.raids && distance < TIMID.calm && !hasCourage(world, foe, dt)) {
    keepAway(world, foe, prey, distance, dt);
    return;
  }
  if (breaksThrough(world, foe, flow, dt)) return;
  if (foe.charges && foe.cooldown <= 0 && distance > CHARGE.from && distance < CHARGE.until && sees(world, foe, prey)) {
    face(foe, prey);
    foe.charge = CHARGE.brace + CHARGE.seconds;
    return;
  }
  walkToward(world, foe, approachSpot(world, foe, prey, distance), flow, dt);
  face(foe, prey);
}

// Whatever has begun a blow or was thrown off balance sees it through.
function isBusy({ dazed, slam, charge }) {
  return dazed > 0 || slam > 0 || charge > 0;
}

export function trackParty(world, dt) {
  keepTrail(world, world.foes.some((foe) => isHostile(foe) && !foe.flees && foe.interest > 0), dt);
}

// Foes that have lost the party go where it was last seen, then look about there, and give up as their interest runs out.
function search(world, foe, flow, dt) {
  const { spot } = world.trail;
  if (isInFirelight(world, spot)) {
    waitAtRim(world, foe, spot, flow, dt);
    return;
  }
  if (hasReachedSpot(world, foe)) {
    lookOverPlaces(world, foe, dt);
    return;
  }
  if (breaksThrough(world, foe, flow, dt)) return;
  if (flow.costs[cellAt(world.map.grid, foe.x, foe.y)] === UNREACHED) {
    lookAbout(world, foe, foe.interest, dt);
    return;
  }
  walkToward(world, foe, spot, flow, dt);
  if (Math.hypot(foe.vx, foe.vy) > 0.5) faceAhead(foe);
}

function breaksThrough(world, foe, flow, dt) {
  const barrier = flow.breaches ? barrierInReach(world, foe, flow) : null;
  if (!barrier) return false;
  face(foe, barrier);
  stand(world, foe, dt);
  if (foe.cooldown <= 0) ram(world, foe, barrier, foe.breaches);
  return true;
}

function keepAway(world, foe, prey, distance, dt) {
  foe.recoils = distance < (foe.recoils ? TIMID.far : TIMID.near);
  if (foe.recoils) {
    walkAroundCorners(world, foe, foe.x - prey.x, foe.y - prey.y, dt);
    faceAhead(foe);
    return;
  }
  stand(world, foe, dt);
  face(foe, prey);
}

// While everyone they hunt is in the firelight, foes wait at its rim.
function waitAtRim(world, foe, goal, flow, dt) {
  if (!goal) {
    stand(world, foe, dt);
    return;
  }
  const fire = firesOf(world).find(({ x, y, light }) => Math.hypot(x - foe.x, y - foe.y) < light + RIM);
  if (!fire) walkToward(world, foe, goal, flow, dt);
  else if (isInFirelight(world, foe)) walkAroundCorners(world, foe, foe.x - fire.x, foe.y - fire.y, dt);
  else stand(world, foe, dt);
  face(foe, goal);
}

// Raiders make for the beacon and turn only on whoever stands close to them.
function raidBeacon(world, foe, distance, dt) {
  const beacon = world.props.get(foe.raids);
  if (!beacon || beacon.blanked) {
    delete foe.raids;
    return false;
  }
  if (distance < RAIDER_SIGHT) return false;
  if (Math.hypot(beacon.x - foe.x, beacon.y - foe.y) > FOE_REACH + foe.size) {
    travel(world, foe, beacon, dt);
    foe.aim = Math.atan2(foe.vy, foe.vx);
    return true;
  }
  face(foe, beacon);
  stand(world, foe, dt);
  if (foe.cooldown <= 0) ram(world, foe, beacon, HARM.CRUSH);
  if (!isStanding(beacon)) world.isBeaconLost = true;
  return true;
}

function closeNest(world, nest) {
  nest.closed = true;
  gainInsight(world, INSIGHT.nest);
  pushTideBack(world);
  nest.health = 0;
  world.events.push({ type: EVENT.NEST_FELL, nest });
  scatter(world, nest.x, nest.y, nest.reward);
}

function chooseFlow(world, foe) {
  const cell = cellAt(world.map.grid, foe.x, foe.y);
  const breachFlow = world.breachFlows[foe.breaches];
  return breachFlow?.costs[cell] < world.chaseFlow.costs[cell] ? breachFlow : world.chaseFlow;
}

function barrierInReach(world, foe, flow) {
  const { grid } = world.map;
  const cell = barrierAhead(grid, flow, foe.x, foe.y);
  if (cell === null) return null;
  const { x, y } = cellCentre(grid, cell);
  return Math.hypot(x - foe.x, y - foe.y) < FOE_REACH ? solidPropAt(world, cell) : null;
}

function beginSlam(world, foe) {
  foe.slam = SLAM.windUp;
  world.events.push({ type: EVENT.SLAM_BEGUN, foe });
}

function bite(world, foe, prey, force = 1) {
  lunge(world, foe);
  hurt(world, prey, foe.damage * force, undefined, foe);
}

function ram(world, foe, barrier, harm) {
  lunge(world, foe);
  batter(world, barrier, foe.slams ? SLAM.damage : foe.damage, harm);
}

function lunge(world, foe) {
  foe.cooldown = FOE_PAUSE;
  foe.swing = 0.18;
  world.events.push({ type: EVENT.SWING, attack: 'bite', x: foe.x, y: foe.y, angle: foe.aim });
}

function approachSpot(world, foe, prey, distance) {
  if (foe.flanks) return flankSpot(foe, prey, distance);
  if (!foe.flutters) return prey;
  const sway = Math.sin(world.time * FLUTTER.rate + foe.id * 1.7) * FLUTTER.width;
  return { x: prey.x + (prey.y - foe.y) / distance * sway, y: prey.y - (prey.x - foe.x) / distance * sway };
}

function nearestPrey(world, foe) {
  return nearestMember(world, foe, (member) => !isInFirelight(world, member) && !(foe.shuns && isShunned(world, member)));
}

function isShunned(world, member) {
  return isHaven(world, member) || isLitBy(lightsAround(world, member), member);
}

function nearestMember(world, foe, accept) {
  let best = null;
  let bestDistance = Infinity;
  for (const member of world.party) {
    if (!isStanding(member) || !accept(member)) continue;
    const distance = Math.hypot(member.x - foe.x, member.y - foe.y);
    if (distance >= bestDistance) continue;
    best = member;
    bestDistance = distance;
  }
  return best;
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
  const hit = prey && Math.hypot(prey.x - foe.x, prey.y - foe.y) < CHARGE.reach && sees(world, foe, prey);
  if (hit) bite(world, foe, prey, CHARGE.force);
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
  forEachNear(world.partyCrowd, x, y, SLAM.reach, (member) => {
    if (sees(world, foe, member)) hurt(world, member, SLAM.damage, undefined, foe);
  });
  forEachNear(world.foeCrowd, x, y, SLAM.reach, (other) => {
    if (FOES[other.kind]?.people && sees(world, foe, other)) hurt(world, other, SLAM.damage, undefined, foe);
  });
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

// Beasts of the night circle just out of the light, and leave when there is nothing to wait for.
function roam(world, foe, dt) {
  const member = nearestMember(world, foe, () => true);
  const distance = member ? Math.hypot(member.x - foe.x, member.y - foe.y) : Infinity;
  if (distance > LURK.gone) {
    foe.gone = true;
    return;
  }
  const outward = Math.atan2(foe.y - member.y, foe.x - member.x);
  const waits = world.night && foe.shuns && distance < foe.sight && !isHaven(world, member);
  const side = foe.id % 2 === 0 ? 1 : -1;
  const turn = waits ? side * (Math.PI / 2 + Math.max(-1.3, Math.min(1.3, (distance - LURK.distance) * 0.6))) : 0;
  foe.gait = waits ? PROWL : 1;
  walkAroundCorners(world, foe, Math.cos(outward + turn), Math.sin(outward + turn), dt);
  foe.aim = Math.atan2(foe.vy, foe.vx);
}

export function dropLoot(world, foe) {
  const { loot, gift, sheds = {} } = FOES[foe.kind];
  scatter(world, foe.x, foe.y, loot);
  const given = gift && isGiftWanted(world, gift) ? gift : null;
  if (given) scatter(world, foe.x, foe.y, { [given]: 1 });
  for (const [item, chance] of Object.entries(sheds)) if (item !== given && hash(foe.id, 78) < chance) scatter(world, foe.x, foe.y, { [item]: 1 });
  if (hash(foe.id, 77) < HERB_CHANCE) scatter(world, foe.x, foe.y, { herb: 1 });
}

function hatch(world, nest) {
  pickUpTrail(world, nearestHero(world, nest));
  const isBrute = nest.brutes > 0 && nest.left % Math.ceil(nest.brood / nest.brutes) === 0;
  const usual = FOE_ORDER[world.nextId % FOE_ORDER.length];
  const kind = isBrute ? 'bull' : (world.night && AFTER_DARK[usual]) || usual;
  const angle = world.nextId * 2.4;
  const spot = openSpotNear(world.map.grid, nest.x + Math.cos(angle) * 1.8, nest.y + Math.sin(angle) * 1.4);
  const { health, patience } = FOES[kind];
  world.foes.push({
    ...FOES[kind], ...spot, kind, id: world.nextId, nest, maxHealth: health, interest: Math.max(patience, HATCHLING_INTEREST),
    vx: 0, vy: 0, aim: Math.PI, cooldown: FOE_PAUSE, swing: 0, hurt: 0,
  });
  world.nextId += 1;
}
