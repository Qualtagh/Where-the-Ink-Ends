import { isStanding } from './combat.js';
import { EVENT } from './commands.js';
import { collect, scatter } from './drops.js';
import { openOffers } from './exchange.js';
import { cryOf } from './evacuation.js';
import { isReadyToLeave, ringBell } from './flight.js';
import { isFleeing, isSettled } from './gate.js';
import { makeAmends } from './goodwill.js';
import { SKY } from './night.js';
import { PROP_KINDS, removeProp, setSolid, USE } from './props.js';
import { openBranch } from './skills.js';
import { talkToBrother, talkToSister } from './quests.js';
import { sleep } from './sleep.js';
import { say } from './speech.js';
import { approach, callThroughWall, STRANGERS } from './strangers.js';
import { TEXT } from './texts.js';
import { isTaking } from './theft.js';

const FULL_UDDER_SECONDS = SKY.day + SKY.night;
const DOOR_KEEPS_CLEAR = 0.8;

export const FOLK = Object.freeze({
  elder: {
    lines: TEXT.elder.lines,
    settled: TEXT.elder.settled,
    gift: { herb: 4, strawHat: 1 },
  },
  trader: {},
  sister: {},
  brother: {},
  warden: { lines: TEXT.warden.lines, settled: TEXT.warden.settled },
  mage: { lines: TEXT.mage.lines },
  knight: { lines: TEXT.knight.lines },
  gatekeeper: { lines: TEXT.gatekeeper.lines },
  cook: { lines: TEXT.cook.lines, gives: 'stew' },
  steward: { lines: TEXT.steward.lines },
  mother: { lines: TEXT.mother.lines },
  carter: { lines: TEXT.carter.lines },
  campfire: {},
  cow: { gives: 'milk' },
});

export function isPerson({ kind }) {
  return FOLK[kind] !== undefined || STRANGERS[kind] !== undefined;
}

export function isUsable(thing) {
  if (isPerson(thing)) return !thing.unseen && !thing.blanked && !thing.away && thing.awake !== true;
  return PROP_KINDS[thing.kind]?.use !== undefined && !thing.opened && !thing.burning && !thing.unseen && !thing.blanked;
}

export function useThing(world, thing) {
  if (isTaking(thing)) world.misdeeds.push({ spot: thing });
  if (FOLK[thing.kind] && isFleeing(world) && cryOf(world, thing)) say(world, thing, cryOf(world, thing));
  else if (FOLK[thing.kind]) (meet[thing.kind] ?? talk)(world, thing);
  else if (STRANGERS[thing.kind]) {
    if (world.strangers.includes(thing)) approach(world, thing);
  } else useProp[PROP_KINDS[thing.kind].use](world, thing);
}

const meet = { cow: milk, cook: feed, trader: openOffers, campfire: openOffers, sister: talkToSister, brother: talkToBrother, elder: consult };

const useProp = {
  [USE.TAKE](world, prop) {
    removeProp(world, prop, null);
    for (const [item, count] of Object.entries(PROP_KINDS[prop.kind].taken)) collect(world, item, count, prop.x, prop.y);
  },
  [USE.OFFERS](world, prop) {
    openOffers(world, prop);
  },
  [USE.GATHER](world, prop) {
    removeProp(world, prop, null);
    for (const [item, count] of Object.entries(PROP_KINDS[prop.kind].yields)) collect(world, item, count, prop.x, prop.y);
  },
  [USE.OPEN](world, prop) {
    prop.opened = true;
    scatter(world, prop.x, prop.y + 0.5, prop.holds);
    world.events.push({ type: EVENT.PROP_CHANGED, prop });
  },
  [USE.READ](world, prop) {
    showPictures(world, prop, prop.words);
    if (prop.teaches) openBranch(world, prop.teaches);
  },
  [USE.SLEEP]: sleep,
  [USE.RING]: ringBell,
  [USE.EAT](world) {
    feed(world, world.folk.find(({ kind }) => kind === 'cook'));
  },
  [USE.LIGHT](world, prop) {
    prop.lit = !prop.lit;
    world.events.push({ type: EVENT.PROP_CHANGED, prop });
    if (prop.lock) tryLock(world, prop.lock);
  },
  [USE.DOOR](world, prop) {
    const bodies = [...world.party, ...world.foes];
    if (!prop.solid && bodies.some((body) => Math.hypot(body.x - prop.x, body.y - prop.y) < DOOR_KEEPS_CLEAR)) return;
    setSolid(world, prop, !prop.solid);
    world.events.push({ type: EVENT.PROP_CHANGED, prop });
  },
};

function tryLock(world, lock) {
  const parts = [...world.props.values()].filter((prop) => prop.lock === lock);
  const doors = parts.filter(({ wanted }) => wanted === undefined);
  const isSolved = parts.every(({ wanted, lit }) => wanted === undefined || wanted === lit);
  for (const door of doors) {
    if (isSolved) removeProp(world, door, null);
    else {
      world.events.push({ type: EVENT.LOCK_STIRRED, door });
      callThroughWall(world, door);
    }
  }
}

function showPictures(world, source, words) {
  world.events.push({ type: EVENT.PICTURES_SHOWN, source, words });
}

// The first word is hers, so that nobody has to wonder whose house it is.
export function greet(world) {
  for (const person of world.folk) {
    if (!person.greets || person.away || !isStanding(world.hero) || isFleeing(world)) continue;
    if (Math.hypot(world.hero.x - person.x, world.hero.y - person.y) >= person.greets) continue;
    if (person.told === 0) talk(world, person);
    else if (!person.urged && isReadyToLeave(world)) {
      person.urged = true;
      say(world, person, TEXT.elder.bell);
    }
  }
}

function consult(world, elder) {
  if (world.isBeaconLost && !isSettled(world)) {
    world.isBeaconLost = false;
    say(world, elder, TEXT.elder.beaconLost);
  } else if (world.grudge) say(world, elder, makeAmends(world));
  else talk(world, elder);
}

function linesOf(world, { kind }) {
  const { lines, settled } = FOLK[kind];
  return settled && isSettled(world) ? settled : lines;
}

function talk(world, person) {
  const { gift } = FOLK[person.kind];
  const lines = linesOf(world, person);
  say(world, person, lines[(person.told ?? 0) % lines.length]);
  if (gift && person.told === 0 && !isSettled(world)) scatter(world, person.x, person.y + 0.7, gift);
  person.told = (person.told ?? 0) + 1;
}

// Anyone may have another bowl once the last one is eaten, so that nobody goes hungry and nobody carries off the pot.
function feed(world, cook) {
  const { gives } = FOLK.cook;
  if (world.bag[gives]) {
    talk(world, cook);
    return;
  }
  say(world, cook, TEXT.cook.serves);
  collect(world, gives, 1, cook.x, cook.y);
}

function milk(world, cow) {
  if (world.time < cow.fullAt) {
    showPictures(world, cow, ['moon', 'to', 'milk']);
    return;
  }
  cow.fullAt = world.time + FULL_UDDER_SECONDS;
  collect(world, FOLK.cow.gives, 1, cow.x, cow.y);
}
