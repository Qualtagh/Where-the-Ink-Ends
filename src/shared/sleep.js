import { foeNear, isHostile } from './combat.js';
import { EVENT } from './commands.js';
import { isFleeing } from './gate.js';
import { calmFoes } from './horde.js';
import { turnSky } from './night.js';
import { advanceTide } from './tide.js';
import { mend } from './wounds.js';

const UNEASY_REACH = 12;

// The party sleeps until dusk or dawn, whichever comes first, and the war goes on meanwhile.
// The time passes for every player, so nobody sleeps while another is in danger.
export function sleep(world, player, bed) {
  const isUneasy = [bed, ...world.players.map(({ hero }) => hero)].some(({ x, y }) => foeNear(world, x, y, UNEASY_REACH, isHostile));
  if (isFleeing(world) || isUneasy) {
    world.events.push({ type: EVENT.PICTURES_SHOWN, source: bed, words: ['warning', 'blightSkull'] });
    return;
  }
  const slept = world.skyLeft;
  world.time += slept;
  calmFoes(world);
  if (world.map.isErased) advanceTide(world, slept);
  turnSky(world);
  for (const member of player.party) mend(world, member, member.maxHealth);
  world.events.push({ type: EVENT.SLEPT });
}
