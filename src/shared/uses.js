import { EVENT } from './commands.js';
import { collect, scatter } from './drops.js';
import { PROP_KINDS, removeProp, setSolid, USE } from './props.js';

const FULL_UDDER_SECONDS = 45;
const DOOR_KEEPS_CLEAR = 0.8;

export const FOLK = Object.freeze({
  elder: {
    words: [['nest', 'to', 'crossbow'], ['blightRat', 'to', 'cat'], ['blightSkull', 'to', 'sword'], ['nest', 'nest', 'to', 'trident'], ['fire', 'to', 'pine'], ['pickaxe', 'to', 'brick'], ['herb', 'to', 'heart']],
    gift: { herb: 4, milk: 1, strawHat: 1 },
  },
  cow: { gives: 'milk' },
});

export function isUsable(thing) {
  if (FOLK[thing.kind]) return true;
  return PROP_KINDS[thing.kind]?.use !== undefined && !thing.opened && !thing.burning && !thing.unseen;
}

export function useThing(world, thing) {
  if (thing.kind === 'elder') talk(world, thing);
  else if (thing.kind === 'cow') milk(world, thing);
  else useProp[PROP_KINDS[thing.kind].use](world, thing);
}

const useProp = {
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
    say(world, prop, prop.words);
  },
  [USE.REST](world) {
    restoreParty(world);
  },
  [USE.SLEEP](world) {
    restoreParty(world);
    world.events.push({ type: EVENT.SLEPT });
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
  if (parts.some(({ wanted, lit }) => wanted !== undefined && wanted !== lit)) return;
  for (const prop of parts) if (prop.wanted === undefined) removeProp(world, prop, null);
}

export function mend(world, member, amount) {
  member.health = Math.min(member.maxHealth, member.health + amount);
  member.revival = 0;
  world.events.push({ type: EVENT.HEALED, member });
}

function restoreParty(world) {
  for (const member of world.party) mend(world, member, member.maxHealth);
}

function say(world, source, words) {
  world.events.push({ type: EVENT.SPOKE, source, words });
}

function talk(world, person) {
  const { words, gift } = FOLK[person.kind];
  say(world, person, words[person.told % words.length]);
  if (person.told === 0) scatter(world, person.x, person.y + 0.7, gift);
  person.told += 1;
}

function milk(world, cow) {
  if (world.time < cow.fullAt) {
    say(world, cow, ['herb', 'wait']);
    return;
  }
  cow.fullAt = world.time + FULL_UDDER_SECONDS;
  collect(world, FOLK.cow.gives, 1, cow.x, cow.y);
}
