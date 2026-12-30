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
  [BARE_HANDS]: { attack: ATTACK.SCRATCH, harm: HARM.CRUSH, reach: 1.2, pause: 0.45, damage: 1.5 },
  fangs: { attack: ATTACK.BITE, harm: HARM.BITE, reach: 1.4, pause: 0.45, damage: 4 },
  claws: { attack: ATTACK.SCRATCH, harm: HARM.CLAW, reach: 1.4, pause: 0.25, damage: 2.5 },
});

export const ITEMS = Object.freeze({
  bow: { label: 'Bow', place: PLACE.HAND },
  crossbow: { label: 'Fan bow: five arrows at once', place: PLACE.HAND },
  sword: { label: 'Sword', place: PLACE.HAND },
  axe: { label: 'Axe: fells trees', place: PLACE.HAND },
  pickaxe: { label: 'Pickaxe: breaks stone and brick', place: PLACE.HAND },
  trident: { label: 'Trident: reaches far', place: PLACE.HAND },
  wand: { label: 'Fire wand: burns everything around the target', place: PLACE.HAND },
  helmet: { label: 'Helmet', place: PLACE.HEAD, armour: 0.15 },
  crown: { label: 'Crown', place: PLACE.HEAD, might: 0.2 },
  strawHat: { label: 'Straw hat', place: PLACE.HEAD, armour: 0.03 },
  coat: { label: 'Coat', place: PLACE.BODY, armour: 0.1 },
  vest: { label: 'Fighter\'s jacket', place: PLACE.BODY, armour: 0.05, haste: 0.05 },
  robe: { label: 'Robe', place: PLACE.BODY, might: 0.1 },
  boot: { label: 'Boots', place: PLACE.FEET, armour: 0.05 },
  hikingBoot: { label: 'Walking boots', place: PLACE.FEET, haste: 0.12 },
  shield: { label: 'Shield', place: PLACE.OFFHAND, armour: 0.25, guards: true },
  lantern: { label: 'Lantern: beasts of the night shun it, and everyone sees it', place: PLACE.OFFHAND, light: 4.5 },
  ring: { label: 'Ring', place: PLACE.CHARM, might: 0.15 },
  beads: { label: 'Beads: health returns even in a fight', place: PLACE.CHARM, mends: 0.6 },
  amulet: { label: 'Amulet: softens blows, and health returns even in a fight', place: PLACE.CHARM, armour: 0.1, mends: 0.5 },
  potion: { label: 'Potion: heals well and revives the fallen', heals: 30, revives: true },
  milk: { label: 'Milk', heals: 18 },
  herb: { label: 'Healing herb: closes small wounds', heals: 10 },
  mushroom: { label: 'Mushroom', heals: 5 },
  bomb: { label: 'Bomb: thrown at the cursor', thrown: ATTACK.BOMB },
  vase: { label: 'Vase: thrown, its noise draws those who keep watch', thrown: ATTACK.VASE },
  bone: { label: 'Bone' },
  scarf: { label: 'Scarf: sentries are slower to notice you', place: PLACE.CHARM, hush: 1 },
  portrait: { label: 'A small picture of a brother and a sister' },
  stew: { label: 'Stew: heals everyone who stands', heals: 16, shared: true },
  medkit: { label: 'Healer\'s bag: closes the wounds of everyone who stands', heals: 100, shared: true },
  wall: { label: 'Wall: built where you point, and mends a broken one', built: true },
  door: { label: 'Door: built where you point', built: true },
  turret: { label: 'Turret: shoots by itself; can be taken up and moved', built: true },
  beacon: { label: 'Beacon: the blank keeps away from its light', built: true },
  wood: { label: 'Wood' },
  stone: { label: 'Stone' },
  cloth: { label: 'Cloth' },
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
