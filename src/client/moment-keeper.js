import { isStanding } from '../shared/combat.js';
import { EVENT } from '../shared/commands.js';
import { inDanger } from '../shared/pointing.js';
import { writeSave } from '../shared/save.js';

const EVERY_SECONDS = 180;
const CLOSEST_SECONDS = 45;
const CALM_SECONDS = 5;

// Marks points to return to: now and then while all is calm, just before the player lays hands on others' goods, and when the Eye first looks at a hero, before it is touched for good.
export function createMomentKeeper(world, moments, takePicture) {
  let sinceLast = CLOSEST_SECONDS;
  let wasCoveting = false;
  const record = (options) => {
    moments.record(writeSave(world), takePicture(), options);
    if (!options?.kept) sinceLast = 0;
  };
  return {
    record,
    update(seconds) {
      sinceLast += seconds;
      const isCoveting = world.players.some(({ coveted }) => coveted !== null);
      const isTempted = isCoveting && !wasCoveting && sinceLast >= CLOSEST_SECONDS;
      wasCoveting = isCoveting;
      const isLeaving = world.events.some(({ type, isAsking }) => type === EVENT.EYE_TOUCHED && isAsking);
      if (isLeaving || isTempted || (sinceLast >= EVERY_SECONDS && isCalm(world))) record();
    },
  };
}

function isCalm(world) {
  return world.players.every(({ hero }) => isStanding(hero) && !inDanger(world, hero)) && world.party.every(({ sinceHurt }) => sinceHurt > CALM_SECONDS);
}
