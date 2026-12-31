import { isStanding } from './combat.js';
import { EVENT } from './commands.js';
import { collect, scatter } from './drops.js';
import { openOffers } from './exchange.js';
import { isReadyToLeave, ringBell } from './flight.js';
import { isFleeing, isSettled } from './gate.js';
import { makeAmends } from './goodwill.js';
import { SKY } from './night.js';
import { PROP_KINDS, removeProp, setSolid, USE } from './props.js';
import { openBranch } from './skills.js';
import { talkOfBrother } from './quests.js';
import { sleep } from './sleep.js';
import { approach, callThroughWall, STRANGERS } from './strangers.js';
import { isTaking } from './theft.js';

const FULL_UDDER_SECONDS = SKY.day + SKY.night;
const DOOR_KEEPS_CLEAR = 0.8;

export const FOLK = Object.freeze({
  elder: {
    lines: [
      'My son\'s house stands empty. Sleep there, and take what you need.',
      'An old bell stands in the north, across the stream. I wouldn\'t touch it.',
      'A short rest helps a little. Real wounds need food or sleep.',
      'Soldiers of bone took a young man to the ruin in the south.',
      'The cow is behind the house. Have some milk, she gives more than I can drink.',
      'That cat isn\'t mine. It only comes by when I\'ve milked the cow.',
      'There are people south of here. They\'d be glad of a hot meal.',
      'Rats pour out of a hole in the east. A hunter took his best bow there and never came back.',
      'A woman went into the cave with a candle. She never came out.',
      'Nobody hunts rats like a cat.',
      'Arrows slip between the bones of a skeleton. Take a sword.',
      'The second hole is worse. A soldier went to close it with a trident. The hole is still there.',
      'Careful with fire. Trees burn.',
      'After dark something hunts beyond the stream. It keeps away from light.',
      'The dead see poorly at night. Unless you carry a lantern.',
      'The land in the east turns white, a little more each day. Holes in the ground feed it.',
      'The white keeps away from a beacon. But something comes at night to put it out.',
      'A pickaxe goes right through brick.',
    ],
    settled: [
      'This house is empty. It\'s yours now.',
      'There\'s a field beside it. The soil is good.',
      'Everyone got out. I counted twice.',
      'I miss the old place. I don\'t miss the rats.',
      'Real wounds need food or sleep. You have a bed for that now.',
    ],
    gift: { herb: 4, strawHat: 1 },
  },
  trader: {},
  sister: {},
  warden: {
    lines: ['Look around, but keep your hands to yourself.', 'It\'s been a hungry year. If you have food to spare, talk to the trader.', 'If you hear something break, that\'s the cat again. I hope.'],
  },
  mage: { lines: ['A gate like that takes all my strength. I could sleep for a week.', 'The white can\'t follow through a closed gate.'] },
  knight: { lines: ['Rest. Nothing comes this far.', 'One day we\'ll take that land back. We\'re not strong enough yet.'] },
  gatekeeper: { lines: ['We walled up the road to the border. Nothing gets through.'] },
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
  if (FOLK[thing.kind]) (meet[thing.kind] ?? talk)(world, thing);
  else if (STRANGERS[thing.kind]) {
    if (world.strangers.includes(thing)) approach(world, thing);
  } else useProp[PROP_KINDS[thing.kind].use](world, thing);
}

const meet = { cow: milk, trader: openOffers, campfire: openOffers, sister: talkOfBrother, elder: consult };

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
      world.events.push({ type: EVENT.SPOKE, source: person, line: 'Nobody is left out there now. Maybe it\'s time to look at the bell in the north.' });
    }
  }
}

function consult(world, elder) {
  if (world.isBeaconLost && !isSettled(world)) {
    world.isBeaconLost = false;
    world.events.push({ type: EVENT.SPOKE, source: elder, line: 'A light in the east went out last night.' });
  } else if (world.grudge) world.events.push({ type: EVENT.SPOKE, source: elder, line: makeAmends(world) });
  else talk(world, elder);
}

function linesOf(world, { kind }) {
  const { lines, settled } = FOLK[kind];
  return settled && isSettled(world) ? settled : lines;
}

function talk(world, person) {
  const { gift } = FOLK[person.kind];
  const lines = linesOf(world, person);
  world.events.push({ type: EVENT.SPOKE, source: person, line: lines[(person.told ?? 0) % lines.length] });
  if (gift && person.told === 0 && !isSettled(world)) scatter(world, person.x, person.y + 0.7, gift);
  person.told = (person.told ?? 0) + 1;
}

function milk(world, cow) {
  if (world.time < cow.fullAt) {
    showPictures(world, cow, ['moon', 'to', 'milk']);
    return;
  }
  cow.fullAt = world.time + FULL_UDDER_SECONDS;
  collect(world, FOLK.cow.gives, 1, cow.x, cow.y);
}
