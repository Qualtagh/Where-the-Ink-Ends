import { HARM } from './materials.js';

export const ATTACK = Object.freeze({
  ARROW: 'arrow', SLASH: 'slash', FIREBALL: 'fireball', BITE: 'bite', SCRATCH: 'scratch', BOMB: 'bomb',
});

export const PLACE = Object.freeze({
  HEAD: 'head', CHARM: 'charm', BODY: 'body', HAND: 'hand', OFFHAND: 'offhand', FEET: 'feet',
});

export const WEAPONS = Object.freeze({
  bow: { attack: ATTACK.ARROW, harm: HARM.PIERCE, reach: 12, pause: 0.3, damage: 2, arrows: 1, pierces: 0 },
  crossbow: { attack: ATTACK.ARROW, harm: HARM.PIERCE, reach: 12, pause: 0.26, damage: 2, arrows: 5, pierces: 1 },
  sword: { attack: ATTACK.SLASH, harm: HARM.CUT, reach: 1.8, pause: 0.38, damage: 5, arc: 1.2 },
  axe: { attack: ATTACK.SLASH, harm: HARM.CHOP, reach: 1.6, pause: 0.7, damage: 6, arc: 0.9 },
  pickaxe: { attack: ATTACK.SLASH, harm: HARM.CRUSH, reach: 1.5, pause: 0.7, damage: 5, arc: 0.7 },
  trident: { attack: ATTACK.SLASH, harm: HARM.THRUST, reach: 2.7, pause: 0.38, damage: 9, arc: 1.4 },
  wand: { attack: ATTACK.FIREBALL, harm: HARM.FIRE, reach: 9.5, pause: 1.4, damage: 4 },
  fangs: { attack: ATTACK.BITE, harm: HARM.BITE, reach: 1.4, pause: 0.45, damage: 4 },
  claws: { attack: ATTACK.SCRATCH, harm: HARM.CLAW, reach: 1.4, pause: 0.25, damage: 2.5 },
});

export const ITEMS = Object.freeze({
  bow: { label: 'Bow', place: PLACE.HAND },
  crossbow: { label: 'Fan bow: five arrows at once', place: PLACE.HAND },
  sword: { label: 'Sword: quick and wide', place: PLACE.HAND },
  axe: { label: 'Axe: fells trees and splits shells and bones', place: PLACE.HAND },
  pickaxe: { label: 'Pickaxe: breaks stone, brick and bones', place: PLACE.HAND },
  trident: { label: 'Trident: reaches far and pierces thick hide', place: PLACE.HAND },
  wand: { label: 'Fire wand: burns spiders and wood', place: PLACE.HAND },
  helmet: { label: 'Helmet: 15% less harm', place: PLACE.HEAD, armour: 0.15 },
  crown: { label: 'Crown: 20% stronger attacks', place: PLACE.HEAD, might: 0.2 },
  strawHat: { label: 'Straw hat', place: PLACE.HEAD, armour: 0.03 },
  coat: { label: 'Coat: 10% less harm', place: PLACE.BODY, armour: 0.1 },
  vest: { label: 'Fighter\'s jacket: 5% faster and 5% less harm', place: PLACE.BODY, armour: 0.05, haste: 0.05 },
  robe: { label: 'Robe: 10% stronger attacks', place: PLACE.BODY, might: 0.1 },
  boot: { label: 'Boots: 5% less harm', place: PLACE.FEET, armour: 0.05 },
  hikingBoot: { label: 'Walking boots: 12% faster', place: PLACE.FEET, haste: 0.12 },
  shield: { label: 'Shield: 25% less harm', place: PLACE.OFFHAND, armour: 0.25 },
  ring: { label: 'Ring: 15% stronger attacks', place: PLACE.CHARM, might: 0.15 },
  beads: { label: 'Beads: wounds close by themselves', place: PLACE.CHARM, mends: 0.6 },
  potion: { label: 'Potion: heals well and revives the fallen', heals: 30, revives: true },
  milk: { label: 'Milk', heals: 18 },
  herb: { label: 'Healing herb', heals: 10 },
  mushroom: { label: 'Mushroom', heals: 5 },
  bomb: { label: 'Bomb: thrown at the cursor', thrown: true },
  wood: { label: 'Wood' },
  stone: { label: 'Stone' },
  cloth: { label: 'Cloth' },
});

export const QUICK_SLOTS = 10;

export function isWeapon(item) {
  return ITEMS[item].place === PLACE.HAND;
}

export function isGear(item) {
  return ITEMS[item].place !== undefined;
}

export function isFood(item) {
  return ITEMS[item].heals !== undefined;
}

export function isConsumable(item) {
  return isFood(item) || ITEMS[item].thrown === true;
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
