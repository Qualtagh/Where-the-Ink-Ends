import { ORDER } from './commands.js';
import { restoreChambers } from './chambers.js';
import { blankBehind, FRONT } from './erasure.js';
import { completeRefuge } from './flight.js';
import { arm, wearGear } from './gear.js';
import { FOES, PARTY } from './kinds.js';
import { createMap } from './map.js';
import { settleLater } from './places.js';
import { createPlayer, own } from './players.js';
import { restoreProps } from './props.js';
import { openTide } from './tide.js';
import { createWorld, thingById } from './simulation.js';

export const VERSION = 2;

const WORLD_FACTS = Object.freeze([
  'time', 'night', 'skyLeft', 'untilOuting', 'nextId', 'nextPropId', 'nextSentryId', 'front', 'grudge', 'sold', 'quests', 'tide', 'tideOwed', 'raids', 'untilRaid', 'isBeaconLost', 'campFound', 'flight', 'places', 'drops', 'shots',
]);
// What a player learned goes with the profile and not with the world, so it is no part of a saved one.
const PLAYER_FACTS = Object.freeze(['slot', 'profileId', 'sneaking', 'heroDown', 'sinceDefeat', 'eyeAskedAt', 'bag', 'quick']);
const BODY_FACTS = Object.freeze(['id', 'kind', 'x', 'y', 'vx', 'vy', 'aim', 'health', 'cooldown', 'swing', 'hurt']);
const MEMBER_FACTS = Object.freeze([...BODY_FACTS, 'weapon', 'keptBare', 'gear', 'sinceHurt', 'wounds', 'revival', 'unseen', 'look']);
const FOE_FACTS = Object.freeze([...BODY_FACTS, 'interest', 'charge', 'slam', 'dazed', 'steadied', 'courageAge', 'brave', 'awake', 'notice', 'provoked', 'patience', 'post', 'raids', 'storms', 'flees', 'cried', 'gear', 'armour', 'damage', 'told']);
const NEST_FACTS = Object.freeze(['id', 'health', 'left', 'untilNext', 'awake', 'provoked', 'vigil', 'hurt', 'closed']);
const FOLK_FACTS = Object.freeze(['id', 'x', 'y', 'away', 'told', 'urged', 'fullAt', 'flees', 'led', 'cried']);

export function writeSave(world) {
  return JSON.stringify({
    version: VERSION,
    ...pick(world, WORLD_FACTS),
    slots: world.slots.map((player) => writePlayer(world, player)),
    props: [...world.props.values()].map(writeProp),
    strangers: world.strangers.map(writeMember),
    foes: world.foes.map(writeFoe),
    foundChambers: world.chambers.filter(({ found }) => found).map(({ name }) => name),
    nests: world.nests.map((nest) => pick(nest, NEST_FACTS)),
    folk: world.folk.map((person) => pick(person, FOLK_FACTS)),
  });
}

// Nobody is in the world that it gives: every player has yet to come in to the slot kept for them.
export function readSave(text, map = createMap()) {
  const saved = withEye(JSON.parse(text));
  if (saved.version !== VERSION) throw new Error(`Unknown save version: ${saved.version}`);
  const world = createWorld({ ...map, isErased: false, props: [], places: [] });
  world.map = map;
  Object.assign(world, pick(saved, WORLD_FACTS), { slots: [], players: [], party: [], host: null });
  // Worlds from before the road was written begin with it already erased.
  world.campFound = saved.campFound ?? true;
  world.front = saved.front ?? FRONT.end;
  if (map.isErased) blankBehind(map.grid, world.front);
  restoreProps(world, saved.props);
  restoreById(world.nests, saved.nests);
  restoreById(world.folk, saved.folk);
  // Turrets could not be broken before they could be built, and were saved with next to no health.
  if (saved.turrets) for (const turret of world.turrets) turret.health = turret.maxHealth;
  world.foes = saved.foes.map((foe) => readFoe(world, foe));
  world.strangers = (saved.strangers ?? []).map((member) => readMember(world, member));
  world.slots = saved.slots.map((player) => readPlayer(world, player));
  for (const place of map.places) {
    if (world.places.includes(place.name)) restoreChambers(world, place, saved.foundChambers);
    else settleLater(world, place);
  }
  completeRefuge(world);
  world.tide = saved.tide;
  if (map.isErased) openTide(world);
  return world;
}

// A bell stood where the Eye stands now.
function withEye({ props, places, ...saved }) {
  return {
    ...saved, places: places?.map((name) => (name === 'bell' ? 'glassEye' : name)),
    props: props?.map((prop) => (prop.kind === 'bell' ? { ...prop, kind: 'glassEye' } : prop)),
  };
}

function writePlayer(world, player) {
  const { party, hero, offered, leftAt } = player;
  return {
    ...pick(player, PLAYER_FACTS), offered: [...offered], party: party.map(writeMember), heroId: hero.id,
    // Whoever is here now is taken to leave with the save, and so goes on from the same place.
    leftAt: leftAt ?? world.time,
  };
}

function readPlayer(world, { party, heroId, offered, leftAt, ...facts }) {
  const player = Object.assign(createPlayer(world, facts), facts, { offered: new Set(offered), leftAt });
  for (const member of party) own(player, readMember(world, member));
  player.hero = player.party.find(({ id }) => id === heroId);
  return player;
}

export function writeProp({ maxHealth, ...prop }) {
  return prop;
}

export function writeFoe(foe) {
  return { ...pick(foe, FOE_FACTS), nestId: foe.nest?.id };
}

export function readFoe(world, { nestId, ...foe }) {
  return { ...FOES[foe.kind], ...foe, maxHealth: FOES[foe.kind].health, nest: world.nests.find(({ id }) => id === nestId) };
}

export function writeMember(member) {
  // Only a hero whose look was chosen has a name of its own; the others are named by their kind.
  return { ...pick(member, member.look ? [...MEMBER_FACTS, 'name'] : MEMBER_FACTS), order: writeOrder(member.order) };
}

export function readMember(world, { order, ...facts }) {
  const kind = PARTY.find((entry) => entry.kind === facts.kind);
  const member = {
    ...kind, ...facts, maxHealth: facts.maxHealth ?? kind.health, training: {},
    // JSON has no Infinity, which is how long ago a member never hurt was hurt.
    sinceHurt: facts.sinceHurt ?? Infinity,
    wounds: facts.wounds ?? 0,
    order: readOrder(world, order),
  };
  arm(member, facts.weapon);
  wearGear(member, facts.gear);
  return member;
}

function writeOrder({ target, ...order }) {
  return { ...order, targetId: target?.id };
}

function readOrder(world, { targetId, ...order }) {
  if (targetId === undefined) return order;
  const target = thingById(world, targetId);
  return target ? { ...order, target } : { type: ORDER.FOLLOW };
}

function restoreById(things, saved) {
  for (const facts of saved) Object.assign(things.find(({ id }) => id === facts.id) ?? {}, facts);
}

function pick(source, names) {
  return Object.fromEntries(names.filter((name) => source[name] !== undefined).map((name) => [name, source[name]]));
}
