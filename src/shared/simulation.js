import { advanceShots, arm, foeNear, hurt, isHostile, isStanding, loose, sees } from './combat.js';
import { COMMAND, ORDER } from './commands.js';
import { createCrowd, fillCrowd, forEachNear, spreadApart } from './crowd.js';
import { gatherDrops } from './drops.js';
import { createFlow, spreadFlow } from './flow.js';
import { pushOutOfSolids } from './grid.js';
import { calmNests, CHASE_REACH, commandFoe, createNests, dropHerb, stirNest } from './horde.js';
import { isFood, isWeapon, ITEMS, put, take } from './items.js';
import { BODY_RADIUS, PARTY } from './kinds.js';
import { createMap } from './map.js';
import { campSpot, canHarm, commandCompanion, commandHero, rest, tendFallen } from './party.js';
import { burn, setUpProps } from './props.js';
import { isUsable, mend } from './uses.js';

export const SLOW_PACE = 0.2;
export const SLOW_SECONDS = 6;
const LONGEST_STEP = 1 / 30;
const FLOW_SECONDS = 0.25;
const FOE_ROOM = 1.25;
const TURRET = Object.freeze({ reach: 13, pause: 0.7, damage: 2 });

export function createWorld(map = createMap()) {
  const world = {
    map, foes: [], shots: [], events: [], nests: createNests(map),
    turrets: map.turrets.map((spot) => ({ ...spot, aim: 0, cooldown: 0 })),
    partyFlow: createFlow(map.grid), heroFlow: createFlow(map.grid), flowAge: Infinity,
    foeCrowd: createCrowd(map.width), partyCrowd: createCrowd(map.width),
    steering: { moveX: 0, moveY: 0, aimX: map.width, aimY: map.camp.y, attack: false },
    folk: map.folk.map((person, i) => ({ ...person, id: 3e6 + i, health: 1, maxHealth: 1, vx: 0, vy: 0, aim: 0, swing: 0, hurt: 0, told: 0, fullAt: 0 })),
    bag: {}, drops: [], time: 0, slowLeft: 0, sinceDefeat: 0, nextId: 1, nextPropId: 0,
  };
  setUpProps(world, map.props);
  world.party = PARTY.map((kind, slot) => ({
    ...kind, ...campSpot(world, slot), id: 1e6 + slot, maxHealth: kind.health, order: { type: ORDER.FOLLOW },
    selected: slot > 0, vx: 0, vy: 0, aim: 0, cooldown: 0, swing: 0, hurt: 0, sinceHurt: 0, revival: 0,
  }));
  for (const member of world.party) arm(member, member.weapon);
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
  const chosen = world.party.filter((member) => member.selected && member !== world.hero);
  const target = command.targetId === undefined ? null : thingById(world, command.targetId);
  switch (command.type) {
    case COMMAND.STEER:
      Object.assign(world.steering, command.steering);
      break;
    case COMMAND.USE:
      if (target && isUsable(target)) world.hero.errand = target;
      break;
    case COMMAND.SELECT:
      world.party.forEach((member, slot) => { member.selected = command.slots.includes(slot); });
      break;
    case COMMAND.GO:
      sendTo(command, chosen);
      break;
    case COMMAND.STRIKE: {
      if (!target) break;
      const able = chosen.filter((member) => canHarm(member, target));
      for (const member of able) member.order = { type: ORDER.STRIKE, target };
      sendTo({ x: target.x, y: target.y + 1 }, chosen.filter((member) => !able.includes(member)));
      break;
    }
    case COMMAND.FETCH: {
      if (!target || chosen.length === 0) break;
      const nearest = chosen.reduce((best, member) => (gap(member, target) < gap(best, target) ? member : best));
      nearest.order = { type: ORDER.FETCH, target };
      break;
    }
    case COMMAND.FOLLOW:
      for (const slot of command.slots) world.party[slot].order = { type: ORDER.FOLLOW };
      break;
    case COMMAND.EQUIP:
      equip(world, world.party[command.slot], command.item);
      break;
    case COMMAND.EAT:
      eat(world, command);
      break;
    case COMMAND.TOGGLE_SLOW:
      world.slowLeft = world.slowLeft > 0 ? 0 : SLOW_SECONDS;
      break;
    default:
      throw new Error(`Unknown command: ${command.type}`);
  }
}

function thingById(world, id) {
  return world.props.get(id) ?? [...world.foes, ...world.nests, ...world.folk].find((thing) => thing.id === id) ?? null;
}

function equip(world, member, weapon) {
  if (!member.armed || !isWeapon(weapon) || !take(world.bag, weapon)) return;
  put(world.bag, member.weapon);
  arm(member, weapon);
}

function eat(world, { item, slot }) {
  const eater = slot === undefined ? neediest(world) : world.party[slot];
  const food = item ?? bestFood(world, eater);
  if (!food || eater.health === eater.maxHealth) return;
  const { heals, revives } = ITEMS[food];
  if ((!isStanding(eater) && !revives) || !take(world.bag, food)) return;
  mend(world, eater, heals);
}

export function nextMeal(world) {
  return bestFood(world, neediest(world));
}

function neediest({ party, bag }) {
  const canRevive = Object.keys(bag).some((item) => ITEMS[item].revives);
  const share = (member) => member.health / member.maxHealth;
  const treatable = party.filter((member) => canRevive || isStanding(member));
  return (treatable.length > 0 ? treatable : party).reduce((worst, member) => (share(member) < share(worst) ? member : worst));
}

function bestFood(world, eater) {
  const missing = eater.maxHealth - eater.health;
  const foods = Object.keys(world.bag).filter((item) => isFood(item) && (isStanding(eater) || ITEMS[item].revives));
  const waste = (item) => Math.abs(ITEMS[item].heals - missing);
  return foods.sort((a, b) => waste(a) - waste(b))[0] ?? null;
}

function gap(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function sendTo(place, members) {
  members.forEach((member, i) => { member.order = { type: ORDER.HOLD, ...spotInGroup(place, i, members.length) }; });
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
  burn(world, dt, (x, y, reach, damage) => {
    for (const crowd of [world.foeCrowd, world.partyCrowd]) forEachNear(crowd, x, y, reach, (body) => hurt(world, body, damage));
  });
  gatherDrops(world, standing, dt);
  for (const member of party) rest(world, member, dt);
  for (const foe of world.foes) if (!isStanding(foe)) dropHerb(world, foe);
  world.foes = world.foes.filter((foe) => isStanding(foe) && !foe.gone);

  const wereBeaten = world.sinceDefeat > 0;
  tendFallen(world, dt);
  if (wereBeaten && world.sinceDefeat === 0) {
    calmNests(world);
  }
}

function refreshFlows(world, standing, dt) {
  world.flowAge += dt;
  if (world.flowAge < FLOW_SECONDS) return;
  world.flowAge = 0;
  spreadFlow(world.map.grid, world.heroFlow, [world.hero]);
  if (world.foes.length > 0 || world.nests.some((nest) => nest.awake)) {
    spreadFlow(world.map.grid, world.partyFlow, standing, CHASE_REACH);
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
