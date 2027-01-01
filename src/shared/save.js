import { ORDER } from './commands.js';
import { restoreChambers } from './chambers.js';
import { blankBehind, FRONT } from './erasure.js';
import { pitchCamp } from './flight.js';
import { arm } from './gear.js';
import { FOES, PARTY } from './kinds.js';
import { createMap } from './map.js';
import { settleLater } from './places.js';
import { restoreProps } from './props.js';
import { train } from './skills.js';
import { openTide } from './tide.js';
import { createWorld, thingById } from './simulation.js';

const VERSION = 1;

const WORLD_FACTS = Object.freeze([
  'time', 'night', 'skyLeft', 'untilOuting', 'sinceDefeat', 'heroDown', 'nextId', 'nextPropId', 'nextSentryId', 'sneaking', 'front', 'grudge', 'sold', 'quests', 'insight', 'learned', 'opened', 'tide', 'tideOwed', 'raids', 'untilRaid', 'isBeaconLost', 'campFound', 'flight', 'places', 'bag', 'quick', 'drops', 'shots',
]);
const BODY_FACTS = Object.freeze(['id', 'kind', 'x', 'y', 'vx', 'vy', 'aim', 'health', 'cooldown', 'swing', 'hurt']);
const MEMBER_FACTS = Object.freeze([...BODY_FACTS, 'weapon', 'keptBare', 'gear', 'sinceHurt', 'wounds', 'revival', 'unseen', 'look']);
const FOE_FACTS = Object.freeze([...BODY_FACTS, 'interest', 'charge', 'slam', 'dazed', 'steadied', 'courageAge', 'brave', 'awake', 'notice', 'provoked', 'patience', 'post', 'raids', 'storms', 'flees', 'cried', 'gear', 'armour', 'damage', 'told']);
const NEST_FACTS = Object.freeze(['id', 'health', 'left', 'untilNext', 'awake', 'provoked', 'vigil', 'hurt', 'closed']);
const FOLK_FACTS = Object.freeze(['id', 'x', 'y', 'away', 'told', 'urged', 'fullAt', 'flees', 'led', 'cried']);

export function writeSave(world) {
  return JSON.stringify({
    version: VERSION,
    ...pick(world, WORLD_FACTS),
    offered: [...world.offered],
    props: [...world.props.values()].map(({ maxHealth, ...prop }) => prop),
    party: world.party.map(writeMember),
    strangers: world.strangers.map(writeMember),
    heroId: world.hero.id,
    foes: world.foes.map((foe) => ({ ...pick(foe, FOE_FACTS), nestId: foe.nest?.id })),
    foundChambers: world.chambers.filter(({ found }) => found).map(({ name }) => name),
    nests: world.nests.map((nest) => pick(nest, NEST_FACTS)),
    folk: world.folk.map((person) => pick(person, FOLK_FACTS)),
  });
}

export function readSave(text, map = createMap()) {
  const saved = JSON.parse(text);
  if (saved.version !== VERSION) throw new Error(`Unknown save version: ${saved.version}`);
  const world = createWorld({ ...map, isErased: false, props: [], places: [] });
  world.map = map;
  Object.assign(world, pick(saved, WORLD_FACTS), { offered: new Set(saved.offered) });
  // Worlds from before the road was written begin with it already erased.
  world.campFound = saved.campFound ?? true;
  world.front = saved.front ?? FRONT.end;
  if (map.isErased) blankBehind(map.grid, world.front);
  restoreProps(world, saved.props);
  restoreById(world.nests, saved.nests);
  restoreById(world.folk, saved.folk);
  // Turrets could not be broken before they could be built, and were saved with next to no health.
  if (saved.turrets) for (const turret of world.turrets) turret.health = turret.maxHealth;
  world.foes = saved.foes.map(({ nestId, ...foe }) => ({
    ...FOES[foe.kind], ...foe, maxHealth: FOES[foe.kind].health, nest: world.nests.find(({ id }) => id === nestId),
  }));
  world.strangers = (saved.strangers ?? []).map((member) => readMember(world, member));
  world.party = saved.party.map((member) => readMember(world, member));
  world.hero = world.party.find(({ id }) => id === saved.heroId);
  for (const place of map.places) {
    if (world.places.includes(place.name)) restoreChambers(world, place, saved.foundChambers);
    else settleLater(world, place);
  }
  pitchCamp(world);
  world.tide = saved.tide;
  if (map.isErased) openTide(world);
  return world;
}

function writeMember(member) {
  // Only a hero whose look was chosen has a name of its own; the others are named by their kind.
  return { ...pick(member, member.look ? [...MEMBER_FACTS, 'name'] : MEMBER_FACTS), order: writeOrder(member.order) };
}

function readMember(world, { order, ...facts }) {
  const kind = PARTY.find((entry) => entry.kind === facts.kind);
  const member = {
    ...kind, ...facts, maxHealth: kind.health,
    // JSON has no Infinity, which is how long ago a member never hurt was hurt.
    sinceHurt: facts.sinceHurt ?? Infinity,
    wounds: facts.wounds ?? 0,
    order: readOrder(world, order),
  };
  arm(member, facts.weapon);
  train(world, member);
  member.health = facts.health;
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
