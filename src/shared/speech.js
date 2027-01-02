import { isStanding } from './combat.js';
import { EVENT } from './commands.js';
import { isAnimal } from './kinds.js';

export function say(world, source, line) {
  if (source) world.events.push({ type: EVENT.SPOKE, source, line });
}

export function speakerOf({ hero, party }) {
  return [hero, ...party].find((member) => isStanding(member) && !isAnimal(member.kind));
}
