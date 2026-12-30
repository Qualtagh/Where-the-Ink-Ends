export const ATTACK = Object.freeze({
  ARROW: 'arrow', SLASH: 'slash', FIREBALL: 'fireball', BITE: 'bite', SCRATCH: 'scratch',
});

export const PARTY = Object.freeze([
  { kind: 'hero', health: 40, speed: 5.4, reach: 12, pause: 0.26, attack: ATTACK.ARROW, damage: 2, size: 0.3 },
  { kind: 'guard', health: 60, speed: 5, reach: 1.7, pause: 0.5, attack: ATTACK.SLASH, damage: 3, size: 0.32 },
  { kind: 'scribe', health: 30, speed: 4.9, reach: 9.5, pause: 1.4, attack: ATTACK.FIREBALL, damage: 4, size: 0.3 },
  { kind: 'dog', health: 35, speed: 6.4, reach: 1.3, pause: 0.5, attack: ATTACK.BITE, damage: 2.5, size: 0.3 },
  { kind: 'cat', health: 25, speed: 6.6, reach: 1.3, pause: 0.3, attack: ATTACK.SCRATCH, damage: 1.5, size: 0.24 },
]);

export const FOES = Object.freeze({
  rat: { health: 2, speed: 4.3, damage: 1, size: 0.24 },
  spider: { health: 3, speed: 3.8, damage: 1.2, size: 0.3 },
  scorpion: { health: 6, speed: 3.4, damage: 2, size: 0.34 },
  bull: { health: 14, speed: 3, damage: 3.5, size: 0.48 },
  hollow: { health: 22, speed: 2.6, damage: 5, size: 0.36 },
});

export const FOE_ORDER = Object.freeze([
  'rat', 'spider', 'rat', 'scorpion', 'spider', 'rat', 'bull', 'rat', 'spider', 'scorpion', 'rat', 'hollow',
]);

export const FOE_REACH = 1.15;
export const FOE_PAUSE = 0.8;
export const BODY_RADIUS = 0.2;
