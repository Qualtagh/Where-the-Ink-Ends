import { BARE_HANDS, PLACE } from './items.js';
import { HARM } from './materials.js';
import { TEXT } from './texts.js';

// The item that wins a stranger over, or the deed that does.
export const WON_BY = Object.freeze({ BONE: 'bone', MILK: 'milk', RESCUE: 'rescue' });
export const TEMPER = Object.freeze({ FOLLOW: 'follow', PATROL: 'patrol', ROAM: 'roam' });

const PERSON_PLACES = Object.freeze(Object.values(PLACE));
const ANIMAL_PLACES = Object.freeze([PLACE.CHARM]);

export const PARTY = Object.freeze([
  {
    kind: 'hero', name: TEXT.names.hero, health: 40, speed: 5.4, size: 0.3, weapon: 'bow', gear: { body: 'coat', feet: 'boot' }, places: PERSON_PLACES,
    temper: TEMPER.FOLLOW, boldness: 8, nerve: 14, retreatsAt: 0.35, comfort: 3.5,
  },
  {
    kind: 'guard', name: TEXT.names.guard, health: 60, speed: 5, size: 0.32, weapon: 'sword', gear: { head: 'helmet', body: 'vest', feet: 'boot' }, places: PERSON_PLACES,
    temper: TEMPER.FOLLOW, boldness: 5.5, nerve: 12, retreatsAt: 0.3,
  },
  {
    kind: 'scribe', name: TEXT.names.scribe, health: 30, speed: 4.9, size: 0.3, weapon: BARE_HANDS, gear: { body: 'robe', feet: 'boot' }, places: PERSON_PLACES,
    temper: TEMPER.FOLLOW, boldness: 9.5, nerve: 40, retreatsAt: 0.45, comfort: 4,
  },
  {
    kind: 'dog', name: TEXT.names.dog, health: 35, speed: 6.4, size: 0.3, weapon: 'fangs', gear: {}, places: ANIMAL_PLACES,
    temper: TEMPER.PATROL, boldness: 8, nerve: 7, retreatsAt: 0.3,
  },
  {
    kind: 'cat', name: TEXT.names.cat, health: 25, speed: 6.6, size: 0.24, weapon: 'claws', gear: {}, places: ANIMAL_PLACES,
    temper: TEMPER.ROAM, boldness: 9, nerve: 5, retreatsAt: 0.5, biggestPrey: 0.31,
  },
]);

export function isAnimal(kind) {
  return PARTY.find((entry) => entry.kind === kind)?.places === ANIMAL_PLACES;
}

export const FOES = Object.freeze({
  rat: { health: 3, speed: 4.3, damage: 1, size: 0.24, sight: 11, patience: 5, courage: 3, takes: { [HARM.CLAW]: 3 } },
  spider: { health: 4, speed: 3.8, damage: 1.2, size: 0.3, sight: 10, patience: 4, flanks: true },
  scorpion: { health: 8, speed: 3.4, damage: 2, size: 0.34, sight: 9, patience: 2.5 },
  // What breaches is the harm a kind does to a barrier in its way. It breaks only what its material lets it.
  rhino: { health: 16, speed: 3, damage: 5, size: 0.44, sight: 12, patience: 7, charges: true, breaches: HARM.CRUSH },
  bull: { health: 70, speed: 2.7, damage: 0, size: 0.6, sight: 13, patience: 9, armour: 0.65, slams: true, breaches: HARM.CRUSH, loot: { potion: 1, pelt: 2 } },
  panther: { health: 18, speed: 5, damage: 4, size: 0.4, sight: 16, patience: 10, flanks: true, shuns: true, loot: { pelt: 1 } },
  bat: { health: 2, speed: 4.8, damage: 1, size: 0.24, sight: 14, patience: 6, flutters: true, takes: { [HARM.CLAW]: 3 } },
  warden: { health: 30, speed: 3.6, damage: 4, size: 0.34, sight: 14, patience: 12, people: true, guard: { offhand: 'shield', armour: 0.5, damage: 6 } },
  hollow: { health: 22, gift: WON_BY.BONE, sheds: { bone: 0.01 }, speed: 2.6, damage: 5, size: 0.36, sight: 16, patience: 25, breaches: HARM.CUT, guard: { offhand: 'blightShield', armour: 0.7, damage: 7 }, takes: { [HARM.PIERCE]: 0.4 } },
  // Something of him is left, and he harms nobody.
  brother: { health: 22, speed: 2.6, damage: 0, size: 0.36, sight: 16, patience: 25, gentle: true, takes: { [HARM.PIERCE]: 0.4 } },
});

export const FOE_ORDER = Object.freeze([
  'rat', 'spider', 'rat', 'scorpion', 'spider', 'rat', 'rhino', 'rat', 'spider', 'scorpion', 'rat', 'hollow',
]);
export const AFTER_DARK = Object.freeze({ rat: 'bat' });

export const FOE_REACH = 1.15;
export const FOE_PAUSE = 0.8;
export const BODY_RADIUS = 0.2;
