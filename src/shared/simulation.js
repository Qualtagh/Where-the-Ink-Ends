import { advanceShots, foeNear, isHostile, isStanding, loose, scorch, sees } from './combat.js';
import { COMMAND, ORDER } from './commands.js';
import { explore } from './chambers.js';
import { createCrowd, fillCrowd, spreadApart } from './crowd.js';
import { gatherDrops } from './drops.js';
import { createFlow, spreadFlow } from './flow.js';
import { arm, equip, unequip, wearGear } from './gear.js';
import { pushOutOfSolids } from './grid.js';
import { calmFoes, CHASE_REACH, commandFoe, createNests, dropHerb, stirNest } from './horde.js';
import { QUICK_SLOTS } from './items.js';
import { BODY_RADIUS, PARTY } from './kinds.js';
import { createMap, openSpotNear } from './map.js';
import { campSpot, canHarm, commandCompanion, commandHero, rest, tendFallen } from './party.js';
import { settle } from './places.js';
import { burn, setUpProps } from './props.js';
import { apply, assign } from './supplies.js';
import { isUsable } from './uses.js';
import { hide, witnessFall } from './watch.js';

export const SLOW_PACE = 0.2;
export const SLOW_SECONDS = 6;
const LONGEST_STEP = 1 / 30;
const FLOW_SECONDS = 0.25;
const FOE_ROOM = 1.25;
const PASS_ON_SECONDS = 1.2;
const TURRET = Object.freeze({ reach: 13, pause: 0.7, damage: 2 });

export function createWorld(map = createMap()) {
  const world = {
    map, foes: [], shots: [], events: [], nests: createNests(map),
    turrets: map.turrets.map((spot) => ({ ...spot, aim: 0, cooldown: 0 })),
    partyFlow: createFlow(map.grid), breachFlow: createFlow(map.grid, { breaches: true }), heroFlow: createFlow(map.grid, { wary: true }), flowAge: Infinity, breachFlowDue: false,
    foeCrowd: createCrowd(map.width), partyCrowd: createCrowd(map.width),
    steering: { moveX: 0, moveY: 0, aimX: map.width, aimY: map.camp.y, attack: false },
    folk: map.folk.map((person, i) => ({ ...person, id: 3e6 + i, health: 1, maxHealth: 1, vx: 0, vy: 0, aim: 0, swing: 0, hurt: 0, told: 0, fullAt: 0 })),
    places: [], chambers: [], bag: {}, quick: Array(QUICK_SLOTS).fill(null), offered: new Set(), drops: [], time: 0, night: false, slowLeft: 0, sinceDefeat: 0, heroDown: 0, sneaking: false, nextId: 1, nextPropId: 0, nextSentryId: 0,
  };
  setUpProps(world, map.props);
  world.party = PARTY.map((kind, slot) => ({
    ...kind, ...campSpot(world, slot), id: 1e6 + slot, maxHealth: kind.health, order: { type: ORDER.FOLLOW },
    vx: 0, vy: 0, aim: 0, cooldown: 0, swing: 0, hurt: 0, sinceHurt: Infinity, revival: 0,
  }));
  for (const member of world.party) {
    arm(member, member.weapon);
    wearGear(member, member.gear);
  }
  for (const place of map.places) settle(world, place);
  [world.hero] = world.party;
  return world;
}

export function step(world, seconds, commands = []) {
  world.events = [];
  for (const command of commands) obey(world, command);
  world.slowLeft = Math.max(0, world.slowLeft - seconds);
  let left = seconds * (world.slowLeft > 0 ? SLOW_PACE : 1);
  while (left > 0) {
    const dt = Math.min(LONGEST_STEP, left);
    advance(world, dt);
    left -= dt;
  }
}

function obey(world, command) {
  const ordered = (command.slots ?? []).map((slot) => world.party[slot]).filter((member) => member && member !== world.hero && isStanding(member));
  const target = command.targetId === undefined ? null : thingById(world, command.targetId);
  switch (command.type) {
    case COMMAND.STEER:
      Object.assign(world.steering, command.steering);
      break;
    case COMMAND.USE:
      if (target && isUsable(target)) world.hero.order = { type: ORDER.FETCH, target };
      break;
    case COMMAND.WALK:
      world.hero.order = journey(world, world.hero, command);
      break;
    case COMMAND.FIGHT:
      if (target) world.hero.order = { type: ORDER.STRIKE, target };
      break;
    case COMMAND.HALT:
      world.hero.order = { type: ORDER.FOLLOW };
      break;
    case COMMAND.PLAY:
      play(world, world.party[command.slot]);
      break;
    case COMMAND.GO:
      sendTo(world, command, ordered);
      break;
    case COMMAND.STRIKE: {
      if (!target) break;
      const able = ordered.filter((member) => canHarm(member, target));
      for (const member of able) member.order = { type: ORDER.STRIKE, target };
      sendTo(world, { x: target.x, y: target.y + 1 }, ordered.filter((member) => !able.includes(member)));
      break;
    }
    case COMMAND.FETCH: {
      if (!target || ordered.length === 0) break;
      const nearest = ordered.reduce((best, member) => (gap(member, target) < gap(best, target) ? member : best));
      nearest.order = { type: ORDER.FETCH, target };
      break;
    }
    case COMMAND.FOLLOW:
      for (const slot of command.slots) world.party[slot].order = { type: ORDER.FOLLOW };
      break;
    case COMMAND.EQUIP:
      equip(world, world.party[command.slot], command.item);
      break;
    case COMMAND.UNEQUIP:
      unequip(world, world.party[command.slot], command.place);
      break;
    case COMMAND.APPLY:
      apply(world, command);
      break;
    case COMMAND.ASSIGN:
      assign(world, command.index, command.item);
      break;
    case COMMAND.TOGGLE_SLOW:
      world.slowLeft = world.slowLeft > 0 ? 0 : SLOW_SECONDS;
      break;
    case COMMAND.TOGGLE_SNEAK:
      world.sneaking = !world.sneaking;
      break;
    case COMMAND.TOGGLE_NIGHT:
      world.night = !world.night;
      break;
    default:
      throw new Error(`Unknown command: ${command.type}`);
  }
}

export function thingById(world, id) {
  return world.props.get(id) ?? [...world.foes, ...world.nests, ...world.folk].find((thing) => thing.id === id) ?? null;
}

function play(world, member) {
  if (!isStanding(member) || member === world.hero) return;
  world.hero.order = { type: ORDER.FOLLOW };
  world.hero = member;
  member.order = { type: ORDER.FOLLOW };
  world.heroDown = 0;
  world.flowAge = Infinity;
}

function passOnControl(world, standing, dt) {
  world.heroDown = isStanding(world.hero) ? 0 : world.heroDown + dt;
  if (world.heroDown < PASS_ON_SECONDS || standing.length === 0) return;
  play(world, standing.reduce((best, member) => (gap(member, world.hero) < gap(best, world.hero) ? member : best)));
}

function gap(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function sendTo(world, place, members) {
  members.forEach((member, i) => {
    member.order = journey(world, member, spotInGroup(place, i, members.length));
  });
}

function journey(world, member, { x, y }) {
  return { type: ORDER.GO, ...openSpotNear(world.map.grid, x, y), stalled: 0, fromX: member.x, fromY: member.y };
}

function spotInGroup({ x, y }, index, count) {
  if (count === 1) return { x, y };
  const angle = (index / count) * Math.PI * 2;
  return { x: x + Math.cos(angle) * 0.9, y: y + Math.sin(angle) * 0.7 };
}

function advance(world, dt) {
  const { map, party } = world;
  world.time += dt;
  const standing = party.filter(isStanding);
  refreshFlows(world, standing, dt);
  fillCrowd(world.partyCrowd, standing);
  fillCrowd(world.foeCrowd, [...world.foes, ...world.nests.filter((nest) => !nest.closed)]);

  for (const actor of [...party, ...world.foes]) cool(actor, dt);
  passOnControl(world, standing, dt);
  explore(world);
  hide(world);
  commandHero(world, world.steering, dt);
  party.forEach((ally, slot) => {
    if (ally !== world.hero && isStanding(ally)) commandCompanion(world, ally, slot, dt);
  });
  for (const nest of world.nests) stirNest(world, nest, dt);
  for (const foe of world.foes) if (isStanding(foe)) commandFoe(world, foe, dt);
  for (const turret of world.turrets) commandTurret(world, turret, dt);

  spreadApart(world.foeCrowd, world.foes, (foe) => foe.size * FOE_ROOM);
  spreadApart(world.partyCrowd, standing, (member) => member.size);
  for (const actor of [...standing, ...world.foes]) pushOutOfSolids(map.grid, actor, BODY_RADIUS);
  advanceShots(world, dt);
  burn(world, dt, (...harmed) => scorch(world, ...harmed));
  gatherDrops(world, standing, dt);
  for (const member of party) rest(world, member, dt);
  for (const foe of world.foes.filter((each) => !isStanding(each))) {
    dropHerb(world, foe);
    if (foe.post) witnessFall(world, foe);
  }
  world.foes = world.foes.filter((foe) => isStanding(foe) && !foe.gone);

  const wereBeaten = world.sinceDefeat > 0;
  tendFallen(world, dt);
  if (wereBeaten && world.sinceDefeat === 0) {
    calmFoes(world);
  }
}

function refreshFlows(world, standing, dt) {
  const { grid } = world.map;
  const hunted = world.foes.some(isHostile) || world.nests.some((nest) => nest.awake);
  world.flowAge += dt;
  if (world.flowAge >= FLOW_SECONDS) {
    world.flowAge = 0;
    spreadFlow(grid, world.heroFlow, [world.hero]);
    if (hunted) spreadFlow(grid, world.partyFlow, standing, CHASE_REACH);
    // Left to the next step, so that no single frame pays for all three flows.
    world.breachFlowDue = hunted;
  } else if (world.breachFlowDue) {
    world.breachFlowDue = false;
    spreadFlow(grid, world.breachFlow, standing, CHASE_REACH);
  }
}

function cool(actor, dt) {
  actor.cooldown -= dt;
  actor.swing -= dt;
  actor.hurt -= dt;
}

function commandTurret(world, turret, dt) {
  turret.cooldown -= dt;
  const target = foeNear(world, turret.x, turret.y, TURRET.reach, (foe) => isHostile(foe) && sees(world, muzzle(turret), foe));
  if (!target) return;
  turret.aim = Math.atan2(target.y - turret.y, target.x - turret.x);
  if (turret.cooldown > 0) return;
  turret.cooldown = TURRET.pause;
  loose(world, muzzle(turret, turret.aim), turret.aim, TURRET.damage);
}

function muzzle(turret, angle = 0) {
  return { x: turret.x + Math.cos(angle) * 0.9, y: turret.y + 0.4 + Math.sin(angle) * 0.9 };
}
