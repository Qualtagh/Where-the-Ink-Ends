import { ORDER } from './commands.js';
import { readFoe, readMember, writeFoe, writeMember, writeProp } from './save.js';

// What those who join see of the world: for every kind of thing, how it is first told of and which of its facts are told when they change.
// Both sides read this list, so a fact is named by its place in it.
const BODY = Object.freeze(['x', 'y', 'vx', 'vy', 'aim', 'swing', 'hurt', 'blanked']);

export const LIVE = Object.freeze({
  props: {
    facts: ['health', 'solid', 'opened', 'lit', 'burning', 'blanked', 'unseen', 'holds', 'aim'],
    of: ({ props }) => props.values(), write: writeProp,
  },
  people: {
    facts: [...BODY, 'health', 'maxHealth', 'wounds', 'revival', 'weapon', 'gear', 'guarding', 'strain', 'hidden', 'unseen', 'order'],
    of: ({ party, strangers }) => [...party, ...strangers], write: writePerson, read: readMember,
  },
  foes: {
    facts: [...BODY, 'health', 'gear', 'awake', 'notice', 'interest', 'slam', 'dazed', 'provoked'],
    of: ({ foes }) => foes, write: writeFoe, read: readFoe, isLocal: true,
  },
  folk: { facts: [...BODY, 'away'], of: ({ folk }) => folk },
  nests: { facts: ['health', 'left', 'awake', 'closed', 'blanked'], of: ({ nests }) => nests },
  drops: { facts: ['x', 'y', 'blanked'], of: ({ drops }) => drops, write: (drop) => drop, read: (world, drop) => drop, isLocal: true },
  shots: { facts: [], of: ({ shots }) => shots, write: ({ turret, struck, ...shot }) => shot, read: (world, shot) => shot, isLocal: true },
});

export const WORLD_FACTS = Object.freeze({
  time: ({ time }) => Math.round(time),
  night: ({ night }) => night,
  front: ({ front }) => roundTo(front, 2),
  tide: ({ tide }) => (tide === undefined ? null : roundTo(tide, 3)),
  grudge: ({ grudge }) => grudge,
  sold: ({ sold }) => sold,
  flight: ({ flight }) => flight && { time: roundTo(flight.time, 2), isOver: flight.isOver, arrivedAt: flight.arrivedAt },
  found: ({ chambers }) => chambers.filter(({ found }) => found).map(({ name }) => name),
  isLost: ({ trail }) => trail.places !== null,
  // Who plays, as whom and with whom.
  roster: ({ players }) => players.map(({ slot, hero, party, sneaking }) => ({ slot, heroId: hero.id, members: party.map(({ id }) => id), sneaking })),
});

export const OWN_FACTS = Object.freeze({
  bag: ({ bag }) => bag,
  quick: ({ quick }) => quick,
  insight: ({ insight }) => insight,
  learned: ({ learned }) => learned,
  opened: ({ opened }) => opened,
  coveted: ({ coveted }) => coveted && { id: coveted.thing.id, by: coveted.by },
});

const DIGITS = Object.freeze({ x: 2, y: 2, aim: 2, swing: 2, hurt: 2, slam: 2, dazed: 2, strain: 2, revival: 2, notice: 2, interest: 0 });
const COUNTED_DOWN = new Set(['swing', 'hurt', 'slam', 'dazed', 'interest']);

// A fact as it is sent: no finer than can be seen, so that what hardly changed is not sent again.
function factOf(thing, fact) {
  const value = thing[fact];
  if (fact === 'order') return orderOf(value);
  if (typeof value !== 'number') return value ?? null;
  if (fact === 'health') return Math.ceil(value * 10) / 10;
  return roundTo(COUNTED_DOWN.has(fact) ? Math.max(0, value) : value, DIGITS[fact] ?? 1);
}

export function roundTo(value, digits) {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

// Looks over the whole world once for all the guests. What has not changed since the last look keeps the same list of facts.
export function createSurvey(world) {
  const seen = Object.fromEntries(Object.keys(LIVE).map((kind) => [kind, new Map()]));
  return {
    seen,
    look() {
      for (const [kind, { facts, of }] of Object.entries(LIVE)) {
        const before = seen[kind];
        seen[kind] = new Map();
        for (const thing of of(world)) {
          const now = facts.map((fact) => factOf(thing, fact));
          const last = before.get(thing.id)?.now;
          seen[kind].set(thing.id, { thing, now: last && now.every((value, i) => isSame(value, last[i])) ? last : now });
        }
      }
    },
  };
}

export function isSame(a, b) {
  return a === b || (typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b));
}

function orderOf({ type, target, x, y }) {
  if (type === ORDER.FOLLOW) return null;
  return target ? { type, targetId: target.id } : { type, x: roundTo(x, 1), y: roundTo(y, 1) };
}

function writePerson(member) {
  return { ...writeMember(member), name: member.name, maxHealth: member.maxHealth };
}
