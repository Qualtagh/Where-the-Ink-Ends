import { HARM } from './materials.js';

export const ATTACK = Object.freeze({
  ARROW: 'arrow', SLASH: 'slash', FIREBALL: 'fireball', BITE: 'bite', SCRATCH: 'scratch', BOMB: 'bomb', VASE: 'vase',
});

export const PLACE = Object.freeze({
  HEAD: 'head', CHARM: 'charm', BODY: 'body', HAND: 'hand', OFFHAND: 'offhand', FEET: 'feet',
});

export const BARE_HANDS = 'fists';

export const WEAPONS = Object.freeze({
  bow: { attack: ATTACK.ARROW, harm: HARM.PIERCE, reach: 12, pause: 0.3, damage: 2, arrows: 1, pierces: 0 },
  crossbow: { attack: ATTACK.ARROW, harm: HARM.PIERCE, reach: 12, pause: 0.26, damage: 2, arrows: 5, pierces: 1 },
  sword: { attack: ATTACK.SLASH, harm: HARM.CUT, reach: 1.8, pause: 0.38, damage: 5, arc: 1.2 },
  axe: { attack: ATTACK.SLASH, harm: HARM.CHOP, reach: 1.6, pause: 0.7, damage: 6, arc: 0.9 },
  pickaxe: { attack: ATTACK.SLASH, harm: HARM.CRUSH, reach: 1.5, pause: 0.7, damage: 5, arc: 0.7 },
  trident: { attack: ATTACK.SLASH, harm: HARM.THRUST, reach: 2.7, pause: 0.38, damage: 9, arc: 1.4 },
  wand: { attack: ATTACK.FIREBALL, harm: HARM.FIRE, reach: 9.5, pause: 1.4, damage: 4 },
  [BARE_HANDS]: { attack: ATTACK.SCRATCH, harm: HARM.PUNCH, reach: 1.2, pause: 0.45, damage: 1.5 },
  fangs: { attack: ATTACK.BITE, harm: HARM.BITE, reach: 1.4, pause: 0.45, damage: 4 },
  claws: { attack: ATTACK.SCRATCH, harm: HARM.CLAW, reach: 1.4, pause: 0.25, damage: 2.5 },
});

export const ITEMS = Object.freeze({
  bow: { place: PLACE.HAND },
  crossbow: { place: PLACE.HAND },
  sword: { place: PLACE.HAND },
  axe: { place: PLACE.HAND },
  pickaxe: { place: PLACE.HAND },
  trident: { place: PLACE.HAND },
  wand: { place: PLACE.HAND },
  helmet: { place: PLACE.HEAD, armour: 0.15 },
  crown: { place: PLACE.HEAD, might: 0.2 },
  strawHat: { place: PLACE.HEAD, armour: 0.03 },
  coat: { place: PLACE.BODY, armour: 0.1 },
  warmCoat: { place: PLACE.BODY, armour: 0.15 },
  vest: { place: PLACE.BODY, armour: 0.05, haste: 0.05 },
  robe: { place: PLACE.BODY, might: 0.1 },
  boot: { place: PLACE.FEET, armour: 0.05 },
  hikingBoot: { place: PLACE.FEET, haste: 0.12 },
  shield: { place: PLACE.OFFHAND, armour: 0.25, guards: true },
  lantern: { place: PLACE.OFFHAND, light: 4.5 },
  ring: { place: PLACE.CHARM, might: 0.15 },
  beads: { place: PLACE.CHARM, mends: 0.6 },
  amulet: { place: PLACE.CHARM, armour: 0.1, mends: 0.5 },
  potion: { heals: 30, revives: true },
  milk: { heals: 18 },
  herb: { heals: 10 },
  mushroom: { heals: 5 },
  bomb: { thrown: ATTACK.BOMB },
  vase: { thrown: ATTACK.VASE },
  bone: { heals: 15, eatenBy: 'dog' },
  scarf: { place: PLACE.CHARM, hush: 1 },
  map: {},
  portrait: {},
  stew: { heals: 16, shared: true, cooked: true },
  medkit: { heals: 100, shared: true },
  bread: { heals: 15, cooked: true },
  wall: { built: true },
  door: { built: true },
  bed: { built: true },
  turret: { built: true },
  beacon: { built: true },
  wood: {},
  stone: {},
  cloth: {},
  pelt: {},
  wheat: {},
});

export const QUICK_SLOTS = 10;

export function isWeapon(item) {
  return ITEMS[item]?.place === PLACE.HAND;
}

export function isGear(item) {
  return ITEMS[item].place !== undefined;
}

export function isFood(item) {
  return ITEMS[item].heals !== undefined;
}

export function canEat({ kind }, item) {
  const { heals, eatenBy = kind } = ITEMS[item];
  return heals !== undefined && eatenBy === kind;
}

export function isConsumable(item) {
  return isFood(item) || ITEMS[item].thrown !== undefined || ITEMS[item].built === true;
}

export function put(bag, item, count = 1) {
  bag[item] = (bag[item] ?? 0) + count;
}

export function take(bag, item) {
  if (!bag[item]) return false;
  bag[item] -= 1;
  if (bag[item] === 0) delete bag[item];
  return true;
}
