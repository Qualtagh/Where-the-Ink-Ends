import { Texture } from 'pixi.js';
import { FONT } from './fonts.js';
import { bakeBadge, bakeStack, bakeStandingStone, bakeBlocks, bakeOnWheels, bakeColour, bakeDyed, bakeEngraved, bakeFan, bakeFurred, bakeGlow, bakeRim, bakeText, context, createCanvas } from './bake.js';
import { GRADE, INK } from './colour.js';
import { bakeDirt } from './dirt.js';
import { bakeHangingHair, bakeHead, bakeHeadOverClothes } from './heads.js';

const DAY = '@day';

const LEAF = Object.freeze({
  night: { line: '#7f9460', fill: '#2a3724' },
  day: { line: '#7d8862', fill: '#bcc298', rim: '#5f6449' },
});
const PINE = Object.freeze({
  night: { line: '#5f8170', fill: '#20302a' },
  day: { line: '#6b8474', fill: '#a9b9a2', rim: '#4f6156' },
});
const ANCIENT = Object.freeze({
  night: { line: '#3f5a4c', fill: '#121c18' },
  day: { line: '#4b6557', fill: '#7f9581', rim: '#33443b' },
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
const PALE_LOOK = Object.freeze({ grade: GRADE.PALE, rim: '#4a3829' });
const toned = (name, emoji, options) => ({
  [name]: colour(emoji, options),
  [dayName(name)]: colour(emoji, { ...PALE_LOOK, ...options }),
});
const isGreen = (red, green, blue) => green > red && green > blue;
const isWax = (red, green, blue) => red - blue < 90;
const vivid = (emoji) => colour(emoji, { grade: GRADE.VIVID, outline: 3 });

const EXTRA_ARROW = Object.freeze({ family: FONT.SYMBOLS, colour: '#a39783', outline: 6 });
const bakeQuiverBow = (bow) => bakeFan(bow, bakeText('➤', EXTRA_ARROW), -Math.PI / 4, [-1.05, -0.5, 0.5, 1.05]);

const TABLE = Object.freeze([
  ['side', 14, 62, 16, 62], ['side', 150, 62, 16, 62], ['side', 34, 62, 12, 44], ['side', 134, 62, 12, 44],
  ['top', 0, 0, 180, 52], ['side', 0, 50, 180, 18],
]);

const CART = Object.freeze([
  ['side', 176, 76, 84, 10], ['top', 8, 36, 176, 16], ['side', 8, 54, 176, 14], ['top', 8, 70, 176, 16],
  ['side', 14, 24, 12, 70], ['side', 88, 24, 12, 70], ['side', 166, 24, 12, 70],
]);
const bakeCart = (colours) => bakeOnWheels(bakeBlocks(CART, colours), bakeText('☸', { family: FONT.SYMBOLS, colour: colours.wheel, outline: 4 }), [0.16, 0.56]);

const STANDING_STONE = Object.freeze({ night: '#1d1b22', day: '#3b3842' });
const bakeTurret = (post, bow) => bakeStack(post, bow, 0.5);

const bakeHealersBag = (options) => bakeBadge(bakeColour('👜', options), bakeColour('❤️', { grade: GRADE.VIVID, outline: 7 }), 0.45);

const FUR = Object.freeze({
  night: { fur: '#4d3324', hair: '#96683f' },
  day: { fur: '#94694a', hair: '#d2a677', rim: PALE_LOOK.rim },
});
const furred = (name, emoji, options) => ({
  [name]: () => bakeFurred(emoji, { ...FUR.night, ...options }),
  [dayName(name)]: () => bakeFurred(emoji, { ...FUR.day, ...options }),
});

const dyed = (name, emoji, dye) => ({
  [name]: () => bakeDyed(emoji, dye, { grade: GRADE.MUTED }),
  [dayName(name)]: () => bakeDyed(emoji, dye, { grade: GRADE.PALE, rim: PALE_LOOK.rim }),
});

const RECIPES = Object.freeze({
  ...scenery('pine', '🌲', PINE),
  ...scenery('ancientTree', '🌲', ANCIENT),
  ...scenery('oak', '🌳', LEAF),
  ...scenery('fern', '🌿', LEAF),
  ...toned('herb', '🌱'),
  ...toned('wheat', '🌾'),
  ...toned('mushroom', '🍄'),
  ...scenery('deadTree', '🌳', ERASED_LAND),
  ...scenery('rock', '🪨', STONE),
  ...scenery('grave', '🪦', STONE),
  ...scenery('mountain', '⛰️', STONE),
  ...toned('stump', '🪵'),
  ...toned('tent', '⛺'),
  ...scenery('sign', '🪧', TIMBER),
  ...toned('bed', '🛏️'),
  ...toned('books', '📚'),
  table: () => bakeBlocks(TABLE, { top: '#8d6c4b', side: '#6d5138' }),
  [dayName('table')]: () => bakeBlocks(TABLE, { top: '#d2ab7c', side: '#ab845a' }),
  cart: () => bakeCart({ top: '#8d6c4b', side: '#6d5138', wheel: '#4a3726' }),
  [dayName('cart')]: () => bakeCart({ top: '#d2ab7c', side: '#ab845a', wheel: '#7d5c3c' }),
  ...toned('chair', '🪑'),
  ...toned('crate', '📦'),
  ...toned('barrel', '🛢️'),
  ...toned('vase', '🏺'),
  candle: colour('🕯️', { grade: GRADE.VIVID, outline: 3 }),
  snuffedCandle: colour('🕯️', { grade: GRADE.VIVID, outline: 3, keeps: isWax, onlyBody: true }),
  lantern: vivid('🏮'),
  ...toned('beacon', '⚱️'),
  ...toned('door', '🚪'),
  ...toned('window', '🪟'),
  ...toned('stew', '🍲'),
  ...toned('bread', '🍞'),
  ...toned('pot', '🫕'),
  medkit: () => bakeHealersBag(),
  [dayName('medkit')]: () => bakeHealersBag(PALE_LOOK),
  wall: colour('🧱', { outline: 3 }),
  turret: () => bakeTurret(bakeColour('🪵'), bakeColour('🏹')),
  [dayName('turret')]: () => bakeTurret(bakeColour('🪵', PALE_LOOK), bakeColour('🏹', PALE_LOOK)),
  brick: colour('🧱', { outline: 0 }),
  fire: vivid('🔥'),
  ...toned('wood', '🪵'),
  ...toned('bow', '🏹'),
  crossbow: () => bakeQuiverBow(bakeColour('🏹')),
  [dayName('crossbow')]: () => bakeQuiverBow(bakeColour('🏹', PALE_LOOK)),
  ...toned('sword', '🗡️', { onlyBody: true }),
  ...toned('axe', '🪓'),
  ...toned('pickaxe', '⛏️'),
  ...toned('trident', '🔱'),
  ...toned('potion', '🧪'),
  ...toned('bone', '🦴'),
  ...toned('milk', '🥛'),
  ...toned('stone', '🪨'),
  ...toned('cloth', '🧵'),
  ...furred('pelt', '👕', { cover: 1, turn: Math.PI }),
  ...toned('chest', '🧰'),
  ...toned('grandmother', '👵'),
  ...toned('cow', '🐄'),
  heart: vivid('❤️'),
  moon: vivid('🌙'),
  bubble: () => bakeText('■', { family: FONT.SYMBOLS, colour: '#f6ecd6' }),
  to: () => bakeText('→', { family: FONT.SANS, colour: '#5c4633' }),
  warning: vivid('⚠️'),
  ...toned('wand', '🪄'),
  ...toned('boot', '👢'),
  ...toned('coat', '🧥'),
  ...furred('warmCoat', '🧥', { cover: 0.5 }),
  ...toned('robe', '👘'),
  ...toned('vest', '🥋'),
  ...toned('helmet', '🪖'),
  ...toned('wornHelmet', '🪖', { keeps: isGreen, onlyBody: true, turn: 0.33 }),
  ...toned('crown', '👑'),
  ...toned('strawHat', '👒'),
  ...toned('shirt', '👕'),
  ...dyed('homespun', '👚', '#c79f6b'),
  ...toned('hikingBoot', '🥾'),
  ...toned('foot', '🦶'),
  ...toned('shield', '🛡️'),
  ...toned('ring', '💍'),
  ...toned('beads', '📿'),
  ...toned('amulet', '🧿'),
  ...toned('bomb', '💣'),
  ...toned('bearded', '🧔'),
  ...toned('woman', '👩'),
  ...toned('greybeard', '👴'),
  ...toned('redhead', '👩‍🦰'),
  ...toned('curlyWoman', '👩‍🦱'),
  ...toned('baldMan', '👨‍🦲'),
  ...toned('fairMan', '👱‍♂️'),
  ...toned('fairWoman', '👱‍♀️'),
  ...toned('man', '👨'),
  ...toned('redheadMan', '👨‍🦰'),
  ...toned('curly', '👨‍🦱'),
  ...toned('scarf', '🧣'),
  ...toned('portrait', '🖼️'),
  ...toned('map', '🗺️'),
  ...toned('mage', '🧙'),
  ...toned('royalGuard', '💂'),
  ...toned('youth', '🧑'),
  ...toned('dog', '🐕‍🦺'),
  ...toned('cat', '🐈‍⬛'),
  blightRat: engraved('🐀', BLIGHTED),
  blightRhino: engraved('🦏', BLIGHTED),
  blightSpider: engraved('🕷️', BLIGHTED),
  blightScorpion: engraved('🦂', BLIGHTED),
  blightPanther: engraved('🐆', BLIGHTED),
  blightBat: engraved('🦇', BLIGHTED),
  blightBull: engraved('🐂', BLIGHTED),
  blightSkull: engraved('💀', BLIGHTED),
  blightCoat: engraved('🧥', BLIGHTED),
  blightShield: engraved('🛡️', { line: BLIGHTED.fill, fill: BLIGHTED.line }),
  blightBoot: engraved('👢', BLIGHTED),
  blightSword: engraved('🗡️', { ...BLIGHTED, onlyBody: true }),
  disc: () => bakeText('●', { family: FONT.SYMBOLS }),
  block: () => bakeText('■', { family: FONT.SYMBOLS }),
  arrow: () => bakeText('➳', { family: FONT.SYMBOLS, colour: '#e8d9b4', outline: 6 }),
  nest: engraved('🕳️', { line: BLIGHTED.fill, fill: BLIGHTED.line }),
  eye: vivid('👁️'),
  takingHand: vivid('🫳'),
  glassEye: () => bakeStandingStone(bakeColour('🪨'), STANDING_STONE.night),
  [dayName('glassEye')]: () => bakeStandingStone(bakeColour('🪨', PALE_LOOK), STANDING_STONE.day),
  eyeGlass: vivid('🧿'),
  alarm: vivid('🔔'),
  gate: vivid('🌀'),
  gazeMark: () => bakeText('•'),
  circle: () => bakeText('○', { family: FONT.SYMBOLS }),
  slash: () => bakeText(')', { colour: '#f4ead2', outline: 5 }),
  scratch: () => bakeText('///', { colour: '#f4ead2', outline: 5 }),
  spark: () => bakeText('✦', { family: FONT.SYMBOLS }),
  burst: vivid('💥'),
  shadow: () => bakeGlow(128),
  glow: () => bakeGlow(256),
});

const textures = new Map();

export function dayName(name) {
  return `${name}${DAY}`;
}

export function hasDayLook(name) {
  const dirty = dirtyPart(name);
  return dirty ? hasDayLook(dirty.clean) : Object.hasOwn(RECIPES, dayName(name)) || chosenPart(name) !== undefined;
}

// Anything can be dirty, so a dirty part is named by where dirt gathers on it, by a seed that scatters the dirt, and by the clean part.
export function dirtyName(name, place, seed) {
  return `dirty ${place} ${seed} ${name}`;
}

function dirtyPart(name) {
  const [, place, seed, clean] = /^dirty (\w+) (\d+) (.*)$/.exec(name) ?? [];
  return clean && { clean, bake: () => bakeDirt(texture(clean).source.resource, place, Number(seed)) };
}

// Parts of a hero whose look was chosen are named by that look, since there are too many of them to list.
const CHOSEN = Object.freeze({
  head: bakeHeadOverClothes,
  hair: bakeHangingHair,
  portrait: (look, light) => bakeHead(look, { ...light, trimmed: true }),
  foot: ({ skin }, { isDay, rim }) => bakeDyed('🦶', skin, { grade: isDay ? GRADE.CHOSEN_PALE : GRADE.CHOSEN, rim }),
});
const chosenName = (part, look) => `chosen ${part} ${JSON.stringify(look)}`;
export const headName = (look) => chosenName('head', look);
export const hairName = (look) => chosenName('hair', look);
export const portraitName = (look) => chosenName('portrait', look);
export const footName = ({ skin }) => chosenName('foot', { skin });

// For a look that is still being chosen: every step of it would otherwise be kept as a texture.
export function bakePart(name) {
  return chosenPart(dayName(name))();
}

function chosenPart(name) {
  const [, part, look, day] = /^chosen (\w+) (\{.*\})(@day)?$/.exec(name) ?? [];
  return part && (() => CHOSEN[part](JSON.parse(look), { isDay: day === DAY, rim: day === DAY ? PALE_LOOK.rim : INK }));
}

export function texture(name) {
  if (!textures.has(name)) {
    const recipe = RECIPES[name] ?? dirtyPart(name)?.bake ?? chosenPart(name) ?? (() => bakeText(name, { outline: name.length === 1 && /[a-z]/.test(name) ? 9 : 0 }));
    textures.set(name, textureOf(recipe()));
  }
  return textures.get(name);
}

const RIM = Object.freeze({ unit: 100, radius: 9, colour: '#ffd873', margin: 0.3 });

export function rimTexture(parts) {
  const key = `rim:${JSON.stringify(parts)}`;
  const { unit, radius, colour, margin } = RIM;
  const height = Math.max(...parts.map((part) => part.height - part.y)) + margin * 2;
  const width = height * 2;
  if (!textures.has(key)) {
    const shape = createCanvas(width * unit, height * unit);
    const ctx = context(shape);
    for (const { name, x, y, height: tall, mirrored } of parts) {
      const { resource } = texture(name).source;
      const wide = (resource.width / resource.height) * tall;
      ctx.setTransform(mirrored ? -unit : unit, 0, 0, unit, (width / 2 + x) * unit, (height - margin + y) * unit);
      ctx.drawImage(resource, -wide / 2, -tall, wide, tall);
    }
    textures.set(key, textureOf(bakeRim(shape, radius, colour)));
  }
  return { texture: textures.get(key), unit, anchorY: ((height - margin) * unit + radius) / (height * unit + radius * 2) };
}

export function textureOf(canvas) {
  const result = Texture.from(canvas);
  result.source.autoGenerateMipmaps = true;
  result.source.scaleMode = 'linear';
  return result;
}
