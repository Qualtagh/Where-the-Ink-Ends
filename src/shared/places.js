import { addChambers } from './chambers.js';
import { ORDER } from './commands.js';
import { hasTileWithin, isInside } from './plan.js';
import { everyMember } from './players.js';
import { addProps, clearProps } from './props.js';
import { leaveStranger } from './strangers.js';
import { postSentry } from './watch.js';

const ROOM_AROUND = 1.5;

export function settle(world, place) {
  world.places.push(place.name);
  addProps(world, place.props);
  for (const stranger of place.strangers ?? []) leaveStranger(world, stranger);
  addChambers(world, place);
  for (const sentry of place.sentries) postSentry(world, sentry);
}

// A world saved before the place was added to the map has other things standing on its ground.
export function settleLater(world, place, clearOf = world.map.camp) {
  const { plan, room = ROOM_AROUND } = place;
  clearProps(world, (prop) => hasTileWithin(plan, prop, room));
  const inTheWay = ({ x, y }) => isInside(plan, x, y);
  for (const body of [...everyMember(world), ...world.drops]) if (inTheWay(body)) Object.assign(body, { x: clearOf.x, y: clearOf.y });
  for (const member of everyMember(world)) if (member.order.x !== undefined && inTheWay(member.order)) member.order = { type: ORDER.FOLLOW };
  for (const foe of world.foes) if (inTheWay(foe) && foe.nest) Object.assign(foe, { x: foe.nest.x, y: foe.nest.y });
  settle(world, place);
}
