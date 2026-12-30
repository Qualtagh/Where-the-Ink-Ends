import { isStanding } from './combat.js';
import { EVENT } from './commands.js';
import { postSentry } from './watch.js';

export function setUpChambers(world) {
  world.chambers = world.map.chambers.map((chamber) => ({ ...chamber, found: false }));
  for (const prop of world.props.values()) prop.unseen = world.chambers.some((chamber) => holds(chamber, prop));
}

export function explore(world) {
  for (const chamber of world.chambers) {
    if (chamber.found || !world.party.some((member) => isStanding(member) && holds(chamber, member))) continue;
    chamber.found = true;
    const props = [...world.props.values()].filter((prop) => prop.unseen && holds(chamber, prop));
    for (const prop of props) prop.unseen = false;
    for (const dweller of chamber.dwellers) postSentry(world, dweller);
    world.events.push({ type: EVENT.CHAMBER_FOUND, chamber, props });
  }
}

function holds({ cells }, { x, y }) {
  return cells.some(({ column, row }) => column === Math.floor(x) && row === Math.floor(y));
}
