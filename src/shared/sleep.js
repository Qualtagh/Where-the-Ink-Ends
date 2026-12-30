import { foeNear, isHostile } from './combat.js';
import { EVENT } from './commands.js';
import { isFleeing } from './gate.js';
import { calmFoes } from './horde.js';
import { turnSky } from './night.js';
import { advanceTide } from './tide.js';
import { mend } from './wounds.js';

const UNEASY_REACH = 12;

// The party sleeps until dusk or dawn, whichever comes first, and the war goes on meanwhile.
export function sleep(world, bed) {
  if (isFleeing(world) || foeNear(world, bed.x, bed.y, UNEASY_REACH, isHostile)) {
    world.events.push({ type: EVENT.PICTURES_SHOWN, source: bed, words: ['blightSkull', 'to', 'wait'] });
    return;
  }
  const slept = world.skyLeft;
  world.time += slept;
  calmFoes(world);
  if (world.map.isErased) advanceTide(world, slept);
  turnSky(world);
  for (const member of world.party) mend(world, member, member.maxHealth);
  world.events.push({ type: EVENT.SLEPT });
}
