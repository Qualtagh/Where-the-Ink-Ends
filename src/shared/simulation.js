import { advanceShots, foeNear, isHostile, isStanding, loose, scorch, sees } from './combat.js';
import { COMMAND, ORDER } from './commands.js';
import { advanceFront, FRONT } from './erasure.js';
import { explore } from './chambers.js';
import { createCrowd, fillCrowd, spreadApart } from './crowd.js';
import { build } from './building.js';
import { exchange } from './exchange.js';
import { gatherDrops } from './drops.js';
import { judge } from './goodwill.js';
import { advanceFlight } from './flight.js';
import { createFlow, spreadFlow } from './flow.js';
import { equip, unequip } from './gear.js';
import { pushOutOfSolids } from './grid.js';
import { calmFoes, CHASE_REACH, commandFoe, createNests, dropLoot, stirNest } from './horde.js';
import { QUICK_SLOTS } from './items.js';
import { BODY_RADIUS, FOES } from './kinds.js';
import { passNight, SKY, turnSky } from './night.js';
import { createMap, openSpotNear } from './map.js';
import { commandCompanion, commandHero, findCamp, postAt, rest, tendFallen } from './party.js';
import { knows, learn, learnFromFall } from './skills.js';
import { settle } from './places.js';
import { burn, setUpProps } from './props.js';
import { createMember, leaveStranger, meetStrangers } from './strangers.js';
import { endSecondAction } from './second-action.js';
import { advanceTide, openTide } from './tide.js';
import { apply, assign } from './supplies.js';
import { isBeside, isMeant, thinkBetter } from './theft.js';
import { greet, isUsable } from './uses.js';
import { hide, postSentry, witnessFall } from './watch.js';

const FIRST_HEARTH_ID = 5e6;
const LONGEST_STEP = 1 / 30;
const FLOW_SECONDS = 0.25;
const FOE_ROOM = 1.25;
const PASS_ON_SECONDS = 1.2;
const CLOCKWORK = 0.6;
const BREACHES = Object.freeze([...new Set(Object.values(FOES).flatMap(({ breaches }) => breaches ?? []))]);
const TURRET = Object.freeze({ reach: 13, pause: 0.7, damage: 2 });

export function createWorld(map = createMap()) {
  const world = {
    map, foes: [], shots: [], events: [], nests: createNests(map),
    partyFlow: createFlow(map.grid), breachFlows: Object.fromEntries(BREACHES.map((breaches) => [breaches, createFlow(map.grid, { breaches })])), heroFlow: createFlow(map.grid, { wary: true }), flowAge: Infinity, breachFlowsDue: [],
    foeCrowd: createCrowd(map.width), partyCrowd: createCrowd(map.width),
    steering: { moveX: 0, moveY: 0, aimX: map.width, aimY: map.camp.y, aiming: false, attack: false, second: false, autoAttack: false, running: false },
    folk: map.folk.map((person, i) => ({ ...person, id: 3e6 + i, health: 1, maxHealth: 1, vx: 0, vy: 0, aim: 0, swing: 0, hurt: 0, told: 0, fullAt: 0 })),
    hearths: map.fires.map(({ x, y }, i) => ({ kind: 'campfire', x, y, id: FIRST_HEARTH_ID + i, health: 1 })),
    places: [], chambers: [], bag: {}, quick: Array(QUICK_SLOTS).fill(null), offered: new Set(), drops: [], time: 0, night: false, skyLeft: SKY.day, untilOuting: 0, sinceDefeat: 0, heroDown: 0, sneaking: false, nextId: 1, nextPropId: 0, nextSentryId: 0, front: FRONT.start, grudge: null, misdeeds: [], coveted: null, sold: [], quests: {}, tideOwed: 0, raids: 0, untilRaid: 0, isBeaconLost: false, campFound: false, flight: null, insight: 0, learned: [], opened: [],
  };
  setUpProps(world, map.props);
  world.party = map.party.map(createMember);
  world.strangers = [];
  for (const stranger of map.strangers) leaveStranger(world, stranger);
  for (const stray of map.strays) postSentry(world, stray);
  for (const place of map.places) settle(world, place);
  [world.hero] = world.party;
  if (map.isErased) openTide(world);
  return world;
}

export function step(world, seconds, commands = []) {
  world.events = [];
  for (const command of commands) obey(world, command);
  let left = seconds;
  while (left > 0) {
    const dt = Math.min(LONGEST_STEP, left);
    advance(world, dt);
    left -= dt;
  }
}

function obey(world, command) {
  const ordered = (command.slots ?? []).map((slot) => world.party[slot]).filter((member) => member !== world.hero && isStanding(member));
  const target = command.targetId === undefined ? null : thingById(world, command.targetId);
  switch (command.type) {
    case COMMAND.STEER:
      Object.assign(world.steering, command.steering);
      break;
    case COMMAND.USE:
      if (!target || !isUsable(target)) break;
      if (isMeant(world, target, COMMAND.USE)) world.hero.order = { type: ORDER.FETCH, target };
      else stepTo(world, target);
      break;
    case COMMAND.WALK:
      world.coveted = null;
      world.hero.order = journey(world, world.hero, command);
      break;
    case COMMAND.FIGHT:
      if (!target) break;
      if (isMeant(world, target, COMMAND.FIGHT)) world.hero.order = { type: ORDER.STRIKE, target };
      else stepTo(world, target);
      break;
    case COMMAND.PLAY:
      play(world, world.party[command.slot]);
      break;
    case COMMAND.WAIT:
      for (const member of ordered) member.order = postAt(member);
      break;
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
    case COMMAND.EXCHANGE:
      exchange(world, thingById(world, command.sourceId), command.index);
      break;
    case COMMAND.BUILD:
      build(world, command.item, command);
      break;
    case COMMAND.LEARN:
      learn(world, command.skill);
      break;
    case COMMAND.TOGGLE_SNEAK:
      world.sneaking = !world.sneaking;
      break;
    case COMMAND.TOGGLE_NIGHT:
      turnSky(world);
      break;
    default:
      throw new Error(`Unknown command: ${command.type}`);
  }
}

export function thingById(world, id) {
  return world.props.get(id) ?? [...world.foes, ...world.nests, ...world.folk, ...world.hearths, ...world.strangers].find((thing) => thing.id === id) ?? null;
}

function play(world, member) {
  if (!isStanding(member) || member === world.hero) return;
  world.hero.order = member.order.type === ORDER.STAY ? postAt(world.hero) : { type: ORDER.FOLLOW };
  endSecondAction(world, world.hero, null);
  world.hero = member;
  world.coveted = null;
  member.order = { type: ORDER.FOLLOW };
  // Whoever waits near the new hero goes on waiting, as nobody has come to fetch them.
  for (const { order } of world.party) if (order.type === ORDER.STAY) order.heroWasAway = false;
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

function journey(world, member, { x, y }) {
  return { type: ORDER.GO, ...openSpotNear(world.map.grid, x, y), stalled: 0, fromX: member.x, fromY: member.y };
}

function stepTo(world, thing) {
  world.hero.order = isBeside(world.hero, thing) ? { type: ORDER.FOLLOW } : journey(world, world.hero, thing);
}

function advance(world, dt) {
  const { map, party } = world;
  world.time += dt;
  const standing = party.filter(isStanding);
  refreshFlows(world, standing, dt);
  fillCrowd(world.partyCrowd, standing);
  const foes = world.foes.filter(({ blanked }) => !blanked);
  fillCrowd(world.foeCrowd, [...foes, ...world.nests.filter((nest) => !nest.closed && !nest.blanked)]);

  for (const actor of [...party, ...world.foes]) cool(actor, dt);
  passOnControl(world, standing, dt);
  explore(world);
  hide(world);
  commandHero(world, world.steering, dt);
  party.forEach((ally, slot) => {
    if (ally !== world.hero && isStanding(ally)) commandCompanion(world, ally, slot, dt);
  });
  judge(world);
  thinkBetter(world);
  passNight(world, dt);
  advanceFlight(world, dt);
  for (const nest of world.nests) stirNest(world, nest, dt);
  for (const foe of foes) if (isStanding(foe)) commandFoe(world, foe, dt);
  for (const turret of world.turrets) if (!turret.blanked) commandTurret(world, turret, dt);

  spreadApart(world.foeCrowd, world.foes, (foe) => foe.size * FOE_ROOM);
  spreadApart(world.partyCrowd, standing, (member) => member.size);
  for (const actor of [...standing, ...world.foes.filter(({ blanked }) => !blanked)]) pushOutOfSolids(map.grid, actor, BODY_RADIUS);
  advanceShots(world, dt);
  burn(world, dt, (...harmed) => scorch(world, ...harmed));
  gatherDrops(world, standing, dt);
  meetStrangers(world);
  greet(world);
  findCamp(world);
  if (map.isErased) {
    advanceFront(world, dt);
    advanceTide(world, dt);
  }
  for (const member of party) rest(world, member, dt);
  for (const foe of world.foes.filter((each) => !isStanding(each))) {
    dropLoot(world, foe);
    learnFromFall(world, foe);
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
    // Left to the next steps, so that no single frame pays for all the flows.
    world.breachFlowsDue = BREACHES.filter((breaches) => world.foes.some((foe) => foe.breaches === breaches && isHostile(foe)));
  } else if (world.breachFlowsDue.length > 0) {
    spreadFlow(grid, world.breachFlows[world.breachFlowsDue.shift()], standing, CHASE_REACH);
  }
}

function cool(actor, dt) {
  actor.cooldown -= dt;
  actor.swing -= dt;
  actor.hurt -= dt;
  if (actor.dazed > 0) actor.dazed -= dt;
  if (actor.steadied > 0) actor.steadied -= dt;
}

function commandTurret(world, turret, dt) {
  turret.cooldown -= dt;
  const target = foeNear(world, turret.x, turret.y, TURRET.reach, (foe) => isHostile(foe) && sees(world, muzzle(turret), foe));
  if (!target) return;
  turret.aim = Math.atan2(target.y - turret.y, target.x - turret.x);
  if (turret.cooldown > 0) return;
  turret.cooldown = TURRET.pause * (knows(world, 'clockwork') ? CLOCKWORK : 1);
  loose(world, muzzle(turret, turret.aim), turret.aim, TURRET.damage);
}

function muzzle(turret, angle = 0) {
  return { x: turret.x + Math.cos(angle) * 0.9, y: turret.y + 0.4 + Math.sin(angle) * 0.9 };
}
