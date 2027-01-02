import { isStanding } from './combat.js';
import { EVENT } from './commands.js';
import { collect, scatter } from './drops.js';
import { openOffers } from './exchange.js';
import { cryOf } from './evacuation.js';
import { isReadyToLeave, touchEye } from './flight.js';
import { isFleeing, isSettled } from './gate.js';
import { openGiving } from './giving.js';
import { makeAmends } from './goodwill.js';
import { SKY } from './night.js';
import { playerWithin } from './players.js';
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

export function isPerson({ kind, player }) {
  return player !== undefined || FOLK[kind] !== undefined || STRANGERS[kind] !== undefined;
}

// Of a party, others deal only with the one whom its player is at the moment.
export function isUsable(thing) {
  if (thing.player) return thing.player.leftAt === null && thing.player.hero === thing && isStanding(thing);
  if (isPerson(thing)) return !thing.unseen && !thing.blanked && !thing.away && thing.awake !== true;
  return PROP_KINDS[thing.kind]?.use !== undefined && !thing.opened && !thing.burning && !thing.unseen && !thing.blanked;
}

export function useThing(world, player, thing) {
  if (isTaking(thing)) world.misdeeds.push({ spot: thing });
  if (thing.player) openGiving(world, player, thing);
  else if (FOLK[thing.kind] && isFleeing(world) && cryOf(world, thing)) say(world, thing, cryOf(world, thing));
  else if (FOLK[thing.kind]) (meet[thing.kind] ?? talk)(world, player, thing);
  else if (STRANGERS[thing.kind]) {
    if (world.strangers.includes(thing)) approach(world, player, thing);
  } else useProp[PROP_KINDS[thing.kind].use](world, player, thing);
}

const meet = { cow: milk, cook: feed, trader: openOffers, campfire: openOffers, sister: talkToSister, brother: talkToBrother, elder: consult };

const useProp = {
  [USE.TAKE](world, player, prop) {
    removeProp(world, prop, null);
    for (const [item, count] of Object.entries(PROP_KINDS[prop.kind].taken)) collect(world, player, item, count, prop.x, prop.y);
  },
  [USE.OFFERS](world, player, prop) {
    openOffers(world, player, prop);
  },
  [USE.GATHER](world, player, prop) {
    removeProp(world, prop, null);
    for (const [item, count] of Object.entries(PROP_KINDS[prop.kind].yields)) collect(world, player, item, count, prop.x, prop.y);
  },
  [USE.OPEN](world, player, prop) {
    prop.opened = true;
    scatter(world, prop.x, prop.y + 0.5, prop.holds);
    world.events.push({ type: EVENT.PROP_CHANGED, prop });
  },
  [USE.READ](world, player, prop) {
    showPictures(world, prop, prop.words);
    if (prop.teaches) openBranch(player, prop.teaches);
  },
  [USE.SLEEP]: sleep,
  [USE.TOUCH]: touchEye,
  [USE.EAT](world, player) {
    feed(world, player, world.folk.find(({ kind }) => kind === 'cook'));
  },
  [USE.LIGHT](world, player, prop) {
    prop.lit = !prop.lit;
    world.events.push({ type: EVENT.PROP_CHANGED, prop });
    if (prop.lock) tryLock(world, prop.lock);
  },
  [USE.DOOR](world, player, prop) {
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
    if (!person.greets || person.away || isFleeing(world)) continue;
    const visitor = playerWithin(world, person, person.greets);
    if (!visitor) continue;
    if (person.told === 0) talk(world, visitor, person);
    else if (!person.urged && isReadyToLeave(world)) {
      person.urged = true;
      say(world, person, TEXT.elder.eye);
    }
  }
}

function consult(world, player, elder) {
  if (world.isBeaconLost && !isSettled(world)) {
    world.isBeaconLost = false;
    say(world, elder, TEXT.elder.beaconLost);
  } else if (world.grudge) say(world, elder, makeAmends(world, player));
  else talk(world, player, elder);
}

function linesOf(world, { kind }) {
  const { lines, settled } = FOLK[kind];
  return settled && isSettled(world) ? settled : lines;
}

function talk(world, player, person) {
  const { gift } = FOLK[person.kind];
  const lines = linesOf(world, person);
  say(world, person, lines[(person.told ?? 0) % lines.length]);
  if (gift && person.told === 0 && !isSettled(world)) scatter(world, person.x, person.y + 0.7, gift);
  person.told = (person.told ?? 0) + 1;
}

// Anyone may have another bowl once the last one is eaten, so that nobody goes hungry and nobody carries off the pot.
function feed(world, player, cook) {
  const { gives } = FOLK.cook;
  if (player.bag[gives]) {
    talk(world, player, cook);
    return;
  }
  say(world, cook, TEXT.cook.serves);
  collect(world, player, gives, 1, cook.x, cook.y);
}

function milk(world, player, cow) {
  if (world.time < cow.fullAt) {
    showPictures(world, cow, ['moon', 'to', 'milk']);
    return;
  }
  cow.fullAt = world.time + FULL_UDDER_SECONDS;
  collect(world, player, FOLK.cow.gives, 1, cow.x, cow.y);
}
