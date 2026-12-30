import { isStanding } from './combat.js';
import { EVENT } from './commands.js';
import { postSentry } from './watch.js';

export function addChambers(world, place) {
  const chambers = chambersOf(place);
  world.chambers.push(...chambers);
  for (const prop of world.props.values()) if (chambers.some((chamber) => holds(chamber, prop))) prop.unseen = true;
}

export function restoreChambers(world, place, found) {
  world.chambers.push(...chambersOf(place).map((chamber) => ({ ...chamber, found: found.includes(chamber.name) })));
}

function chambersOf({ name, chambers }) {
  return chambers.map((chamber, i) => ({ ...chamber, name: `${name}:${i}`, found: false }));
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
