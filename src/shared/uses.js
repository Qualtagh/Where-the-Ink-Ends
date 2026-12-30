import { isStanding } from './combat.js';
import { EVENT } from './commands.js';
import { collect, scatter } from './drops.js';
import { openOffers } from './exchange.js';
import { makeAmends } from './goodwill.js';
import { turnSky } from './night.js';
import { PROP_KINDS, removeProp, setSolid, USE } from './props.js';
import { openBranch } from './skills.js';
import { talkOfBrother } from './quests.js';
import { approach, callThroughWall, STRANGERS } from './strangers.js';

const FULL_UDDER_SECONDS = 45;
const DOOR_KEEPS_CLEAR = 0.8;

export const FOLK = Object.freeze({
  elder: {
    lines: [
      'My son\'s house stands empty. Sleep there, and take what you need.',
      'Eat herbs when you\'re hurt. They help.',
      'Soldiers of bone took a young man to the ruin in the south.',
      'Give the cat some milk. It will follow you anywhere.',
      'South of here they trade for wood and stone.',
      'Rats pour out of a hole in the east. It hides a fine bow.',
      'A woman went into the cave with a candle. She never came out.',
      'Nobody hunts rats like a cat.',
      'Arrows slip between the bones of a skeleton. Take a sword.',
      'The second hole is worse. But it hides a trident.',
      'Careful with fire. Trees burn.',
      'After dark something hunts beyond the stream. It keeps away from light.',
      'The dead see poorly at night. Unless you carry a lantern.',
      'The land in the east turns white, a little more each day. Holes in the ground feed it.',
      'The white keeps away from a beacon. But something comes at night to put it out.',
      'A pickaxe goes right through brick.',
    ],
    gift: { herb: 4, milk: 1, strawHat: 1 },
  },
  trader: {},
  sister: {},
  warden: {
    lines: ['Look around, but keep your hands to yourself.', 'The trader takes wood and stone.', 'If you hear something break, that\'s the cat again. I hope.'],
  },
  campfire: {},
  cow: { gives: 'milk' },
});

export function isPerson({ kind }) {
  return FOLK[kind] !== undefined || STRANGERS[kind] !== undefined;
}

export function isUsable(thing) {
  if (isPerson(thing)) return !thing.unseen && !thing.blanked && thing.awake !== true;
  return PROP_KINDS[thing.kind]?.use !== undefined && !thing.opened && !thing.burning && !thing.unseen && !thing.blanked;
}

export function useThing(world, thing) {
  if (thing.owned && TAKING.has(PROP_KINDS[thing.kind].use)) world.misdeeds.push({ spot: thing });
  if (FOLK[thing.kind]) (meet[thing.kind] ?? talk)(world, thing);
  else if (STRANGERS[thing.kind]) {
    if (world.strangers.includes(thing)) approach(world, thing);
  } else useProp[PROP_KINDS[thing.kind].use](world, thing);
}

const TAKING = new Set([USE.OPEN, USE.GATHER, USE.TAKE]);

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
  [USE.REST](world) {
    restoreParty(world);
  },
  [USE.SLEEP](world) {
    restoreParty(world);
    turnSky(world);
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

export function mend(world, member, amount) {
  member.health = Math.min(member.maxHealth, member.health + amount);
  member.revival = 0;
  world.events.push({ type: EVENT.HEALED, member });
}

function restoreParty(world) {
  for (const member of world.party) mend(world, member, member.maxHealth);
}

function showPictures(world, source, words) {
  world.events.push({ type: EVENT.PICTURES_SHOWN, source, words });
}

// The first word is hers, so that nobody has to wonder whose house it is.
export function greet(world) {
  for (const person of world.folk) {
    if (!person.greets || person.told > 0 || !isStanding(world.hero)) continue;
    if (Math.hypot(world.hero.x - person.x, world.hero.y - person.y) < person.greets) talk(world, person);
  }
}

function consult(world, elder) {
  if (world.isBeaconLost) {
    world.isBeaconLost = false;
    world.events.push({ type: EVENT.SPOKE, source: elder, line: 'A light in the east went out last night.' });
  } else if (world.grudge) world.events.push({ type: EVENT.SPOKE, source: elder, line: makeAmends(world) });
  else talk(world, elder);
}

function talk(world, person) {
  const { lines, gift } = FOLK[person.kind];
  world.events.push({ type: EVENT.SPOKE, source: person, line: lines[(person.told ?? 0) % lines.length] });
  if (gift && person.told === 0) scatter(world, person.x, person.y + 0.7, gift);
  person.told = (person.told ?? 0) + 1;
}

function milk(world, cow) {
  if (world.time < cow.fullAt) {
    showPictures(world, cow, ['herb', 'wait']);
    return;
  }
  cow.fullAt = world.time + FULL_UDDER_SECONDS;
  collect(world, FOLK.cow.gives, 1, cow.x, cow.y);
}
