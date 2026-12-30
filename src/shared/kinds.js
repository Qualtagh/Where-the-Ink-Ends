import { WEAPON } from './items.js';

export const TEMPER = Object.freeze({ FOLLOW: 'follow', PATROL: 'patrol', ROAM: 'roam' });

export const PARTY = Object.freeze([
  { kind: 'hero', health: 40, speed: 5.4, size: 0.3, weapon: WEAPON.BOW, armed: true },
  {
    kind: 'guard', health: 60, speed: 5, size: 0.32, weapon: WEAPON.SWORD, armed: true,
    temper: TEMPER.FOLLOW, boldness: 5.5, nerve: 9, retreatsAt: 0.3,
  },
  {
    kind: 'scribe', health: 30, speed: 4.9, size: 0.3, weapon: WEAPON.WAND, armed: true,
    temper: TEMPER.FOLLOW, boldness: 9.5, nerve: 40, retreatsAt: 0.45, comfort: 4,
  },
  {
    kind: 'dog', health: 35, speed: 6.4, size: 0.3, weapon: WEAPON.FANGS, armed: false,
    temper: TEMPER.PATROL, boldness: 8, nerve: 7, retreatsAt: 0.3,
  },
  {
    kind: 'cat', health: 25, speed: 6.6, size: 0.24, weapon: WEAPON.CLAWS, armed: false,
    temper: TEMPER.ROAM, boldness: 9, nerve: 5, retreatsAt: 0.5, biggestPrey: 0.31,
  },
]);

export const FOES = Object.freeze({
  rat: { health: 2, speed: 4.3, damage: 1, size: 0.24, sight: 11, patience: 5, courage: 3 },
  spider: { health: 3, speed: 3.8, damage: 1.2, size: 0.3, sight: 10, patience: 4, flanks: true },
  scorpion: { health: 6, speed: 3.4, damage: 2, size: 0.34, sight: 9, patience: 2.5 },
  rhino: { health: 14, speed: 3, damage: 3.5, size: 0.44, sight: 12, patience: 7, charges: true },
  hollow: { health: 22, speed: 2.6, damage: 5, size: 0.36, sight: 16, patience: 25 },
});

export const FOE_ORDER = Object.freeze([
  'rat', 'spider', 'rat', 'scorpion', 'spider', 'rat', 'rhino', 'rat', 'spider', 'scorpion', 'rat', 'hollow',
]);

export const FOE_REACH = 1.15;
export const FOE_PAUSE = 0.8;
export const BODY_RADIUS = 0.2;
