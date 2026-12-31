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
  bow: { label: 'Bow', place: PLACE.HAND },
  crossbow: { label: 'Fan bow: five arrows', place: PLACE.HAND },
  sword: { label: 'Sword', place: PLACE.HAND },
  axe: { label: 'Axe: fells trees', place: PLACE.HAND },
  pickaxe: { label: 'Pickaxe: breaks stone', place: PLACE.HAND },
  trident: { label: 'Trident: reaches far', place: PLACE.HAND },
  wand: { label: 'Fire wand: burns an area', place: PLACE.HAND },
  helmet: { label: 'Helmet', place: PLACE.HEAD, armour: 0.15 },
  crown: { label: 'Crown', place: PLACE.HEAD, might: 0.2 },
  strawHat: { label: 'Straw hat', place: PLACE.HEAD, armour: 0.03 },
  coat: { label: 'Coat', place: PLACE.BODY, armour: 0.1 },
  warmCoat: { label: 'Warm coat', place: PLACE.BODY, armour: 0.15 },
  vest: { label: 'Fighter\'s jacket', place: PLACE.BODY, armour: 0.05, haste: 0.05 },
  robe: { label: 'Robe', place: PLACE.BODY, might: 0.1 },
  boot: { label: 'Boots', place: PLACE.FEET, armour: 0.05 },
  hikingBoot: { label: 'Walking boots', place: PLACE.FEET, haste: 0.12 },
  shield: { label: 'Shield', place: PLACE.OFFHAND, armour: 0.25, guards: true },
  lantern: { label: 'Lantern: scares night beasts, gives you away', place: PLACE.OFFHAND, light: 4.5 },
  ring: { label: 'Ring', place: PLACE.CHARM, might: 0.15 },
  beads: { label: 'Beads: heal in a fight', place: PLACE.CHARM, mends: 0.6 },
  amulet: { label: 'Amulet: heals in a fight', place: PLACE.CHARM, armour: 0.1, mends: 0.5 },
  potion: { label: 'Potion: heals, revives', heals: 30, revives: true },
  milk: { label: 'Milk', heals: 18 },
  herb: { label: 'Healing herb', heals: 10 },
  mushroom: { label: 'Mushroom', heals: 5 },
  bomb: { label: 'Bomb', thrown: ATTACK.BOMB },
  vase: { label: 'Vase: throw to distract sentries', thrown: ATTACK.VASE },
  bone: { label: 'Bone' },
  scarf: { label: 'Scarf: harder to notice', place: PLACE.CHARM, hush: 1 },
  map: { label: 'Map' },
  portrait: { label: 'Picture of a brother and sister' },
  stew: { label: 'Stew: heals everyone', heals: 16, shared: true },
  medkit: { label: 'Healer\'s bag: fully heals everyone', heals: 100, shared: true },
  bread: { label: 'Bread', heals: 15 },
  wall: { label: 'Wall: also mends a damaged one', built: true },
  door: { label: 'Door', built: true },
  turret: { label: 'Turret: shoots foes', built: true },
  beacon: { label: 'Beacon: holds back the blank', built: true },
  wood: { label: 'Wood' },
  stone: { label: 'Stone' },
  cloth: { label: 'Cloth' },
  pelt: { label: 'Pelt' },
  wheat: { label: 'Wheat' },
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
