import { EVENT } from './commands.js';

export function say(world, source, line) {
  if (source) world.events.push({ type: EVENT.SPOKE, source, line });
}
