import { HARM } from './materials.js';

export const ATTACK = Object.freeze({
  ARROW: 'arrow', SLASH: 'slash', FIREBALL: 'fireball', BITE: 'bite', SCRATCH: 'scratch',
});

export const WEAPON = Object.freeze({
  BOW: 'bow', CROSSBOW: 'crossbow', SWORD: 'sword', AXE: 'axe', PICKAXE: 'pickaxe', TRIDENT: 'trident', WAND: 'wand',
  FANGS: 'fangs', CLAWS: 'claws',
});

export const WEAPONS = Object.freeze({
  bow: { attack: ATTACK.ARROW, harm: HARM.PIERCE, reach: 12, pause: 0.26, damage: 2, arrows: 1, pierces: 0 },
  crossbow: { attack: ATTACK.ARROW, harm: HARM.PIERCE, reach: 12, pause: 0.24, damage: 2, arrows: 5, pierces: 1 },
  sword: { attack: ATTACK.SLASH, harm: HARM.CUT, reach: 1.7, pause: 0.5, damage: 3, arc: 1.1 },
  axe: { attack: ATTACK.SLASH, harm: HARM.CHOP, reach: 1.6, pause: 0.7, damage: 5, arc: 0.9 },
  pickaxe: { attack: ATTACK.SLASH, harm: HARM.MINE, reach: 1.5, pause: 0.7, damage: 4, arc: 0.7 },
  trident: { attack: ATTACK.SLASH, harm: HARM.CUT, reach: 2.6, pause: 0.4, damage: 7, arc: 1.4 },
  wand: { attack: ATTACK.FIREBALL, harm: HARM.FIRE, reach: 9.5, pause: 1.4, damage: 4 },
  fangs: { attack: ATTACK.BITE, harm: HARM.CLAW, reach: 1.3, pause: 0.5, damage: 2.5 },
  claws: { attack: ATTACK.SCRATCH, harm: HARM.CLAW, reach: 1.3, pause: 0.3, damage: 1.5 },
});

export const ITEMS = Object.freeze({
  bow: { label: 'Bow' },
  crossbow: { label: 'Fan bow: five arrows at once' },
  sword: { label: 'Sword' },
  axe: { label: 'Axe: fells trees quickly' },
  pickaxe: { label: 'Pickaxe: breaks stone and brick' },
  trident: { label: 'Trident: a long, wide sweep' },
  wand: { label: 'Fire wand' },
  potion: { label: 'Potion: heals well and revives the fallen', heals: 30, revives: true },
  milk: { label: 'Milk', heals: 18 },
  herb: { label: 'Healing herb', heals: 10 },
  mushroom: { label: 'Mushroom', heals: 5 },
  wood: { label: 'Wood' },
  stone: { label: 'Stone' },
  cloth: { label: 'Cloth' },
});

export function isWeapon(item) {
  return Object.hasOwn(WEAPONS, item);
}

export function isFood(item) {
  return ITEMS[item].heals !== undefined;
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
