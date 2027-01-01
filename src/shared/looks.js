// What a hero can look like. Everything can be combined with everything.
export const GENDERS = Object.freeze(['woman', 'man', 'neither']);
export const FACES = Object.freeze(['calm', 'cheerful', 'serious', 'smirking', 'doubting', 'winking', 'bored', 'angry', 'sad', 'worried', 'pleading', 'surprised', 'grimacing']);
export const HAIRCUTS = Object.freeze(['bald', 'short', 'fringe', 'peak', 'curls', 'tousled', 'wavy', 'sides', 'bun', 'tails', 'bob', 'long', 'flowing', 'cloud']);
export const BEARDS = Object.freeze(['none', 'stubble', 'moustache', 'goatee', 'full', 'pointed', 'long']);

const NATURAL = Object.freeze({
  skin: ['#f8dcc4', '#eec39a', '#dba67a', '#c08658', '#9c653f', '#774a2e', '#543222', '#3a2219'],
  hair: ['#1b1614', '#3b261b', '#5a3a24', '#7d4a2a', '#a8562a', '#c9a05a', '#8f8a84', '#ece7dc'],
  eyes: ['#3b2415', '#6b4226', '#8a7434', '#b07a24', '#4d8a48', '#3f7fb0', '#8fb8cc', '#7d8588'],
});
const WONDROUS = Object.freeze({
  skin: ['#f6efdc', '#17141a', '#b8332a', '#d97a2b', '#e6c12e', '#4f9a3c', '#3b6fc4', '#7a4fb0'],
  hair: ['#b8271f', '#e07a22', '#e6c12e', '#4f9a3c', '#3fa8a0', '#3b6fc4', '#7a4fb0', '#dc7fa8'],
  eyes: ['#c22f26', '#e07a22', '#ead03a', '#3fc07a', '#35b5b0', '#5b4fd0', '#a04fc0', '#17141a'],
});
export const COLOURS = Object.freeze({
  skin: [...NATURAL.skin, ...WONDROUS.skin], hair: [...NATURAL.hair, ...WONDROUS.hair], eyes: [...NATURAL.eyes, ...WONDROUS.eyes],
});

// Only what chance picks depends on the gender; the player may choose anything.
const USUAL = Object.freeze({
  woman: { haircuts: ['fringe', 'tousled', 'wavy', 'bun', 'tails', 'bob', 'long', 'flowing', 'cloud'], beards: ['none'] },
  man: { haircuts: ['bald', 'short', 'fringe', 'peak', 'curls', 'tousled', 'wavy', 'sides', 'flowing'], beards: BEARDS },
  neither: { haircuts: HAIRCUTS, beards: ['none'] },
});
const EVERYDAY_FACES = Object.freeze(['calm', 'cheerful', 'serious', 'smirking']);
export const LONGEST_NAME = 16;

export function randomLook(gender, random = Math.random) {
  const oneOf = (list) => pickOne(list, random);
  return {
    gender,
    face: oneOf(EVERYDAY_FACES),
    haircut: oneOf(USUAL[gender].haircuts),
    beard: oneOf(USUAL[gender].beards),
    skin: oneOf(NATURAL.skin),
    hair: oneOf(NATURAL.hair),
    eyes: oneOf(NATURAL.eyes),
  };
}

export function pickOne(list, random = Math.random) {
  return list[Math.floor(random() * list.length)];
}

export function properName(typed) {
  return typed.trim().replace(/\s+/g, ' ').slice(0, LONGEST_NAME).trim();
}
