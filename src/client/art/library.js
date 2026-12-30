import { Texture } from '/node_modules/pixi.js/dist/pixi.mjs';
import { FONT } from '../../shared/constants.js';
import { bakeColour, bakeEngraved, bakeGlow, bakeText } from './bake.js';
import { GRADE } from './colour.js';

const LEAF = Object.freeze({ line: '#7f9460', fill: '#2a3724' });
const PINE = Object.freeze({ line: '#5f8170', fill: '#20302a' });
const TIMBER = Object.freeze({ line: '#8d7455', fill: '#2c2219' });
const STONE = Object.freeze({ line: '#857d70', fill: '#2a2723' });
const ERASED_LAND = Object.freeze({ line: '#8f8778', fill: '#141211' });
const BLIGHTED = Object.freeze({ line: '#e6dcc6', fill: '#100e0d' });

const engraved = (emoji, inks) => () => bakeEngraved(emoji, inks);
const colour = (emoji, options) => () => bakeColour(emoji, options);
const vivid = (emoji) => colour(emoji, { grade: GRADE.VIVID, outline: 3 });

const RECIPES = Object.freeze({
  pine: engraved('🌲', PINE),
  oak: engraved('🌳', LEAF),
  fern: engraved('🌿', LEAF),
  herb: engraved('🌱', LEAF),
  mushroom: colour('🍄'),
  deadTree: engraved('🌳', ERASED_LAND),
  rock: engraved('🪨', STONE),
  grave: engraved('🪦', STONE),
  stump: colour('🪵'),
  tent: colour('⛺'),
  sign: engraved('🪧', TIMBER),
  bed: colour('🛏️'),
  books: colour('📚'),
  table: engraved('📦', TIMBER),
  chair: colour('🪑'),
  crate: colour('📦'),
  barrel: colour('🛢️'),
  vase: colour('🏺'),
  candle: colour('🕯️', { grade: GRADE.VIVID, outline: 3 }),
  lantern: vivid('🏮'),
  door: colour('🚪'),
  window: colour('🪟'),
  brick: colour('🧱', { outline: 0 }),
  fire: vivid('🔥'),
  wood: colour('🪵'),
  bow: colour('🏹'),
  sword: colour('🗡️'),
  wand: colour('🪄'),
  boot: colour('👢'),
  coat: colour('🧥'),
  robe: colour('👘'),
  vest: colour('🥋'),
  helmet: colour('🪖'),
  bearded: colour('🧔'),
  woman: colour('👩'),
  youth: colour('🧑'),
  dog: colour('🐕‍🦺'),
  cat: colour('🐈‍⬛'),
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
  slash: () => bakeText(')', { colour: '#f4ead2' }),
  scratch: () => bakeText('///', { colour: '#f4ead2' }),
  shadow: () => bakeGlow(128),
  glow: () => bakeGlow(256),
});

const textures = new Map();

export function texture(name) {
  if (!textures.has(name)) {
    const recipe = RECIPES[name] ?? (() => bakeText(name));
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
