import { advanceShots, isHostile, isStanding, scorch } from './combat.js';
import { COMMAND, ORDER } from './commands.js';
import { advanceFront, FRONT } from './erasure.js';
import { explore } from './chambers.js';
import { createCrowd, fillCrowd, spreadApart } from './crowd.js';
import { build } from './building.js';
import { isCottageWhole } from './cottage.js';
import { exchange } from './exchange.js';
import { gatherDrops } from './drops.js';
import { askToJoin, give } from './giving.js';
import { judge } from './goodwill.js';
import { advanceFlight } from './flight.js';
import { createFlow, spreadFlow } from './flow.js';
import { equip, unequip } from './gear.js';
import { pushOutOfSolids } from './grid.js';
import { calmFoes, CHASE_REACH, commandFoe, createNests, dropLoot, stirNest, trackParty } from './horde.js';
import { BODY_RADIUS, FOES } from './kinds.js';
import { passNight, SKY, turnSky } from './night.js';
import { createMap, openSpotNear } from './map.js';
import { commandCompanion, commandHero, findCamp, play, postAt, rest, tendFallen } from './party.js';
import { createPlayer, friendsOf, own, present } from './players.js';
import { createProfile } from './profile.js';
import { learn, learnFromFall, train } from './skills.js';
import { settle } from './places.js';
import { listenToBrother } from './quests.js';
import { burn, setUpProps } from './props.js';
import { say, speakerOf } from './speech.js';
import { TEXT } from './texts.js';
import { createTrail, isLost } from './search.js';
import { callVisitors, createMember, leaveStranger, meetStrangers } from './strangers.js';
import { advanceTide, openTide } from './tide.js';
import { apply, assign } from './supplies.js';
import { commandTurret } from './turrets.js';
import { isBeside, isMeant, thinkBetter } from './theft.js';
import { greet, isUsable } from './uses.js';
import { hide, postSentry, witnessFall } from './watch.js';

const FIRST_HEARTH_ID = 5e6;
const LONGEST_STEP = 1 / 30;
const FLOW_SECONDS = 0.25;
const FOE_ROOM = 1.25;
const PASS_ON_SECONDS = 1.2;
const BREACHES = Object.freeze([...new Set(Object.values(FOES).flatMap(({ breaches }) => breaches ?? []))]);

export function createWorld(map = createMap(), profile = createProfile()) {
  const world = {
    map, foes: [], shots: [], events: [], nests: createNests(map), slots: [], players: [], party: [], strangers: [], host: null,
    chaseFlow: createFlow(map.grid), breachFlows: Object.fromEntries(BREACHES.map((breaches) => [breaches, createFlow(map.grid, { breaches })])), flowAge: Infinity, trail: createTrail(), flowsDue: [],
    foeCrowd: createCrowd(map.width), partyCrowd: createCrowd(map.width),
    folk: map.folk.map((person, i) => ({ ...person, id: 3e6 + i, health: 1, maxHealth: 1, vx: 0, vy: 0, aim: 0, cooldown: 0, swing: 0, hurt: 0, told: 0, fullAt: 0 })),
    hearths: map.fires.map(({ x, y }, i) => ({ kind: 'campfire', x, y, id: FIRST_HEARTH_ID + i, health: 1 })),
    places: [], chambers: [], drops: [], time: 0, night: false, skyLeft: SKY.day, untilOuting: 0, nextId: 1, nextPropId: 0, nextSentryId: 0, front: FRONT.start, grudge: null, misdeeds: [], quests: {}, tideOwed: 0, raids: 0, untilRaid: 0, isBeaconLost: false, campFound: false, flight: null,
  };
  setUpProps(world, map.props);
  begin(world, profile);
  for (const stranger of map.strangers) leaveStranger(world, stranger);
  for (const stray of map.strays) postSentry(world, stray);
  for (const place of map.places) settle(world, place);
  if (map.isErased) openTide(world);
  return world;
}

// The first player begins with the party and at the place that the map gives.
function begin(world, { id, name, look, insight, learned, opened }) {
  const player = createPlayer(world, { slot: 0, profileId: id });
  Object.assign(player, { insight, learned: [...learned], opened: [...opened] });
  for (const placed of world.map.party) own(player, createMember(placed));
  Object.assign(player.hero, { ...(name ? { name } : {}), ...(look ? { look } : {}) });
  for (const member of player.party) train(player, member);
  world.slots.push(player);
  present(world, player);
}

// The commands are those of the host. Each one from a guest comes with the player who gave it.
export function step(world, seconds, commands = [], fromGuests = []) {
  world.events = [];
  for (const command of commands) obey(world, world.host, command);
  for (const { player, command } of fromGuests) obey(world, player, command);
  let left = seconds;
  while (left > 0) {
    const dt = Math.min(LONGEST_STEP, left);
    advance(world, dt);
    left -= dt;
  }
}

function obey(world, player, command) {
  const { party, hero } = player;
  // A companion may have gone to another player since the command was given.
  if (command.slot !== undefined && !party[command.slot]) return;
  const named = (command.slots ?? []).map((slot) => party[slot]).filter(Boolean);
  const target = command.targetId === undefined ? null : thingById(world, command.targetId);
  const friends = friendsOf(world, player);
  const friend = friends.find(({ slot }) => slot === command.friendSlot);
  switch (command.type) {
    case COMMAND.STEER:
      Object.assign(player.steering, command.steering);
      break;
    case COMMAND.USE: {
      const used = target ?? friends.map((other) => other.hero).find(({ id }) => id === command.targetId);
      if (!used || !isUsable(used)) break;
      if (isMeant(world, player, used, COMMAND.USE)) hero.order = { type: ORDER.FETCH, target: used };
      else stepTo(world, hero, used);
      break;
    }
    case COMMAND.WALK:
      player.coveted = null;
      hero.order = journey(world, hero, command);
      break;
    case COMMAND.FIGHT:
      if (!target) break;
      if (isMeant(world, player, target, COMMAND.FIGHT)) hero.order = { type: ORDER.STRIKE, target };
      else stepTo(world, hero, target);
      break;
    case COMMAND.PLAY:
      play(world, player, party[command.slot]);
      break;
    case COMMAND.WAIT:
      for (const member of named) if (member !== hero && isStanding(member)) member.order = postAt(member);
      break;
    case COMMAND.FOLLOW:
      for (const member of named) member.order = { type: ORDER.FOLLOW };
      break;
    case COMMAND.EQUIP:
      equip(player, party[command.slot], command.item);
      break;
    case COMMAND.UNEQUIP:
      unequip(player, party[command.slot], command.place);
      break;
    case COMMAND.APPLY:
      apply(world, player, command);
      break;
    case COMMAND.ASSIGN:
      assign(player, command.index, command.item);
      break;
    case COMMAND.EXCHANGE:
      exchange(world, player, thingById(world, command.sourceId), command.index);
      break;
    case COMMAND.GIVE:
      if (friend) give(world, player, friend, command.item, command.count);
      break;
    case COMMAND.ASK_TO_JOIN:
      if (friend) askToJoin(world, player, friend, party.find(({ id }) => id === command.memberId));
      break;
    case COMMAND.BUILD:
      buildUp(world, player, command);
      break;
    case COMMAND.LEARN:
      learn(world, player, command.skill);
      break;
    case COMMAND.TOGGLE_SNEAK:
      player.sneaking = !player.sneaking;
      break;
    case COMMAND.TOGGLE_NIGHT:
      turnSky(world);
      break;
    default:
      throw new Error(`Unknown command: ${command.type}`);
  }
}

function buildUp(world, player, { item, x, y }) {
  const wasWhole = isCottageWhole(world);
  build(world, player, item, { x, y });
  if (!wasWhole && isCottageWhole(world)) say(world, speakerOf(player), TEXT.cottage.whole);
}

export function thingById(world, id) {
  return world.props.get(id) ?? [...world.foes, ...world.nests, ...world.folk, ...world.hearths, ...world.strangers].find((thing) => thing.id === id) ?? null;
}

function passOnControl(world, player, dt) {
  const { hero, party } = player;
  const standing = party.filter(isStanding);
  player.heroDown = isStanding(hero) ? 0 : player.heroDown + dt;
  if (player.heroDown < PASS_ON_SECONDS || standing.length === 0) return;
  play(world, player, standing.reduce((best, member) => (gap(member, hero) < gap(best, hero) ? member : best)));
}

function gap(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function journey(world, member, { x, y }) {
  return { type: ORDER.GO, ...openSpotNear(world.map.grid, x, y), stalled: 0, fromX: member.x, fromY: member.y };
}

function stepTo(world, hero, thing) {
  hero.order = isBeside(hero, thing) ? { type: ORDER.FOLLOW } : journey(world, hero, thing);
}

function advance(world, dt) {
  const { map, party } = world;
  world.time += dt;
  const standing = party.filter(isStanding);
  refreshFlows(world, standing, dt);
  fillCrowd(world.partyCrowd, standing);
  const foes = world.foes.filter(({ blanked }) => !blanked);
  fillCrowd(world.foeCrowd, [...foes, ...world.nests.filter((nest) => !nest.closed && !nest.blanked)]);

  for (const actor of [...party, ...world.foes, ...world.folk]) cool(actor, dt);
  for (const player of world.players) passOnControl(world, player, dt);
  explore(world);
  hide(world);
  for (const player of world.players) {
    commandHero(world, player, dt);
    player.party.forEach((ally, slot) => {
      if (ally !== player.hero && isStanding(ally)) commandCompanion(world, ally, slot, dt);
    });
  }
  judge(world);
  for (const player of world.players) thinkBetter(world, player);
  passNight(world, dt);
  advanceFlight(world, dt);
  for (const nest of world.nests) stirNest(world, nest, dt);
  for (const foe of foes) if (isStanding(foe)) commandFoe(world, foe, dt);
  trackParty(world, dt);
  for (const turret of world.turrets) if (!turret.blanked) commandTurret(world, turret, dt);

  spreadApart(world.foeCrowd, world.foes, (foe) => foe.size * FOE_ROOM);
  spreadApart(world.partyCrowd, standing, (member) => member.size);
  for (const actor of [...standing, ...world.foes.filter(({ blanked }) => !blanked)]) pushOutOfSolids(map.grid, actor, BODY_RADIUS);
  advanceShots(world, dt);
  burn(world, dt, (...harmed) => scorch(world, ...harmed));
  gatherDrops(world, standing, dt);
  meetStrangers(world);
  callVisitors(world);
  greet(world);
  listenToBrother(world);
  findCamp(world);
  if (map.isErased) {
    advanceFront(world, dt);
    advanceTide(world, dt);
  }
  for (const member of party) rest(world, member, dt);
  for (const foe of world.foes.filter((each) => !isStanding(each))) {
    dropLoot(world, foe);
    if (!foe.slainBy?.flees) learnFromFall(world, foe);
    if (foe.post) witnessFall(world, foe);
  }
  world.foes = world.foes.filter((foe) => isStanding(foe) && !foe.gone);

  const wereAllBeaten = !party.some(isStanding);
  tendFallen(world, dt);
  if (wereAllBeaten && party.some(isStanding)) calmFoes(world);
}

function refreshFlows(world, standing, dt) {
  const { grid } = world.map;
  const goals = isLost(world) ? [world.trail.spot] : standing;
  const hunted = world.foes.some(isHostile) || world.nests.some((nest) => nest.awake);
  world.flowAge += dt;
  if (world.flowAge >= FLOW_SECONDS) {
    world.flowAge = 0;
    const [first, ...others] = world.players;
    const spreadAround = ({ hero, heroFlow }) => spreadFlow(grid, heroFlow, [hero]);
    spreadAround(first);
    if (hunted) spreadFlow(grid, world.chaseFlow, goals, CHASE_REACH);
    // Left to the next steps, so that no single frame pays for all the flows.
    world.flowsDue = [
      ...BREACHES.filter((breaches) => world.foes.some((foe) => foe.breaches === breaches && isHostile(foe))).map((breaches) => () => spreadFlow(grid, world.breachFlows[breaches], goals, CHASE_REACH)),
      ...others.map((player) => () => spreadAround(player)),
    ];
  } else if (world.flowsDue.length > 0) world.flowsDue.shift()();
}

function cool(actor, dt) {
  actor.cooldown -= dt;
  actor.swing -= dt;
  actor.hurt -= dt;
  if (actor.dazed > 0) actor.dazed -= dt;
  if (actor.steadied > 0) actor.steadied -= dt;
}
