import { BEARDS, FACES, GENDERS, HAIRCUTS, properName } from './looks.js';
import { BRANCHES, pointsLeft, SKILLS } from './skills.js';

const COLOUR = /^#[0-9a-f]{6}$/i;
const ID = /^[0-9a-zA-Z-]{16,64}$/;
const SHAPES = Object.freeze({ gender: GENDERS, face: FACES, haircut: HAIRCUTS, beard: BEARDS });
const COLOURED = Object.freeze(['skin', 'hair', 'eyes']);

// What goes with a player from game to game. The id is random and long enough never to be met twice.
export function createProfile({ name, look } = {}) {
  return { id: crypto.randomUUID(), name, look, insight: 0, learned: [], opened: [] };
}

// A profile sent by another player is checked before it is let in. Gives null when it makes no sense.
export function soundProfile(sent) {
  const { id, name, look, insight, learned, opened } = sent ?? {};
  if (typeof id !== 'string' || !ID.test(id) || typeof name !== 'string' || properName(name) === '') return null;
  if (look !== undefined && !isLook(look)) return null;
  if (!Number.isFinite(insight) || insight < 0 || !isListFrom(learned, Object.keys(SKILLS)) || !isListFrom(opened, BRANCHES.map((branch) => branch.name))) return null;
  if (pointsLeft({ insight, learned }) < 0) return null;
  return { id, name: properName(name), look: look && lookFrom(look), insight, learned: [...learned], opened: [...opened] };
}

function isLook(look) {
  return typeof look === 'object' && look !== null
    && Object.entries(SHAPES).every(([field, options]) => options.includes(look[field]))
    && COLOURED.every((field) => typeof look[field] === 'string' && COLOUR.test(look[field]));
}

function lookFrom(look) {
  return Object.fromEntries([...Object.keys(SHAPES), ...COLOURED].map((field) => [field, look[field]]));
}

function isListFrom(list, known) {
  return Array.isArray(list) && new Set(list).size === list.length && list.every((each) => known.includes(each));
}
