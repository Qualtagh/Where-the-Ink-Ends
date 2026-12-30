import { Texture } from 'pixi.js';
import { FONT } from './fonts.js';
import { bakeColour, bakeEngraved, bakeGlow, bakeText } from './bake.js';
import { GRADE } from './colour.js';

const LEAF = Object.freeze({
  night: { line: '#7f9460', fill: '#2a3724' },
  day: { line: '#7d8862', fill: '#bcc298', rim: '#5f6449' },
});
const PINE = Object.freeze({
  night: { line: '#5f8170', fill: '#20302a' },
  day: { line: '#6b8474', fill: '#a9b9a2', rim: '#4f6156' },
});
const TIMBER = Object.freeze({
  night: { line: '#8d7455', fill: '#2c2219' },
  day: { line: '#8a6a48', fill: '#d6ba92', rim: '#6b5038' },
});
const STONE = Object.freeze({
  night: { line: '#857d70', fill: '#2a2723' },
  day: { line: '#8c8477', fill: '#cbc2b2', rim: '#665f55' },
});
const ERASED_LAND = Object.freeze({
  night: { line: '#8f8778', fill: '#141211' },
  day: { line: '#b7ae9e', fill: '#e9e2d4', rim: '#a39a8a' },
});
const BLIGHTED = Object.freeze({ line: '#e6dcc6', fill: '#100e0d' });

const engraved = (emoji, inks) => () => bakeEngraved(emoji, inks);
const scenery = (name, emoji, inks) => ({
  [name]: engraved(emoji, inks.night),
  [dayName(name)]: engraved(emoji, inks.day),
});
const colour = (emoji, options) => () => bakeColour(emoji, options);
const toned = (name, emoji) => ({
  [name]: colour(emoji),
  [dayName(name)]: colour(emoji, { grade: GRADE.PALE, rim: '#4a3829' }),
});
const vivid = (emoji) => colour(emoji, { grade: GRADE.VIVID, outline: 3 });

const RECIPES = Object.freeze({
  ...scenery('pine', '🌲', PINE),
  ...scenery('oak', '🌳', LEAF),
  ...scenery('fern', '🌿', LEAF),
  ...scenery('herb', '🌱', LEAF),
  ...toned('mushroom', '🍄'),
  ...scenery('deadTree', '🌳', ERASED_LAND),
  ...scenery('rock', '🪨', STONE),
  ...scenery('grave', '🪦', STONE),
  ...toned('stump', '🪵'),
  ...toned('tent', '⛺'),
  ...scenery('sign', '🪧', TIMBER),
  ...toned('bed', '🛏️'),
  ...toned('books', '📚'),
  ...scenery('table', '📦', TIMBER),
  ...toned('chair', '🪑'),
  ...toned('crate', '📦'),
  ...toned('barrel', '🛢️'),
  ...toned('vase', '🏺'),
  candle: colour('🕯️', { grade: GRADE.VIVID, outline: 3 }),
  lantern: vivid('🏮'),
  ...toned('door', '🚪'),
  ...toned('window', '🪟'),
  brick: colour('🧱', { outline: 0 }),
  fire: vivid('🔥'),
  ...toned('wood', '🪵'),
  ...toned('bow', '🏹'),
  ...toned('sword', '🗡️'),
  ...toned('wand', '🪄'),
  ...toned('boot', '👢'),
  ...toned('coat', '🧥'),
  ...toned('robe', '👘'),
  ...toned('vest', '🥋'),
  ...toned('helmet', '🪖'),
  ...toned('bearded', '🧔'),
  ...toned('woman', '👩'),
  ...toned('youth', '🧑'),
  ...toned('dog', '🐕‍🦺'),
  ...toned('cat', '🐈‍⬛'),
  blightRat: engraved('🐀', BLIGHTED),
  blightBull: engraved('🐂', BLIGHTED),
  blightSpider: engraved('🕷️', BLIGHTED),
  blightScorpion: engraved('🦂', BLIGHTED),
  blightSkull: engraved('💀', BLIGHTED),
  blightCoat: engraved('🧥', BLIGHTED),
  blightBoot: engraved('👢', BLIGHTED),
  blightSword: engraved('🗡️', BLIGHTED),
  block: () => bakeText('█', { family: FONT.SYMBOLS }),
  arrow: () => bakeText('➳', { family: FONT.SYMBOLS, colour: '#e8d9b4', outline: 6 }),
  nest: engraved('🕳️', { line: BLIGHTED.fill, fill: BLIGHTED.line }),
  flag: vivid('🚩'),
  ring: () => bakeText('○', { family: FONT.SYMBOLS }),
  slash: () => bakeText(')', { colour: '#f4ead2', outline: 5 }),
  scratch: () => bakeText('///', { colour: '#f4ead2', outline: 5 }),
  spark: () => bakeText('✦', { family: FONT.SYMBOLS }),
  burst: vivid('💥'),
  shadow: () => bakeGlow(128),
  glow: () => bakeGlow(256),
});

const textures = new Map();

export function dayName(name) {
  return `${name}@day`;
}

export function hasDayLook(name) {
  return Object.hasOwn(RECIPES, dayName(name));
}

export function texture(name) {
  if (!textures.has(name)) {
    const recipe = RECIPES[name] ?? (() => bakeText(name, { outline: name.length === 1 && /[a-z]/.test(name) ? 9 : 0 }));
    textures.set(name, textureOf(recipe()));
  }
  return textures.get(name);
}

export function textureOf(canvas) {
  const result = Texture.from(canvas);
  result.source.autoGenerateMipmaps = true;
  result.source.scaleMode = 'linear';
  return result;
}
