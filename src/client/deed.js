import { COMMAND } from '../shared/commands.js';
import { foeAt, obstacleAt, usableAt } from '../shared/pointing.js';
import { canHarm } from '../shared/props.js';
import { covetedAt } from '../shared/theft.js';
import { thingById } from '../shared/simulation.js';

export function startDeed(world, spotUnderFinger, send) {
  let deed = deedAt(world, spotUnderFinger());
  send(deed);
  return () => {
    const { x, y } = spotUnderFinger();
    if (deed.type === COMMAND.WALK) send({ type: COMMAND.WALK, x, y });
    if (deed.type !== COMMAND.FIGHT || thingById(world, deed.targetId)?.health > 0) return;
    const next = foeAt(world, x, y);
    if (!next) return;
    deed = { type: COMMAND.FIGHT, targetId: next.id };
    send(deed);
  };
}

// What a click takes besides usable things: goods already reached for, by their mark, and goods that can only be broken.
export function goodsDeedAt(world, { x, y }) {
  const onMark = covetedAt(world, x, y);
  if (onMark) return onMark;
  const obstacle = obstacleAt(world, x, y);
  return obstacle?.owned && canHarm(world, world.hero, obstacle) ? { type: COMMAND.FIGHT, targetId: obstacle.id } : null;
}

function deedAt(world, { x, y }) {
  const foe = foeAt(world, x, y);
  if (foe) return { type: COMMAND.FIGHT, targetId: foe.id };
  const thing = usableAt(world, x, y);
  if (thing) return { type: COMMAND.USE, targetId: thing.id };
  const onMark = covetedAt(world, x, y);
  if (onMark) return onMark;
  const obstacle = obstacleAt(world, x, y);
  if (obstacle && canHarm(world, world.hero, obstacle)) return { type: COMMAND.FIGHT, targetId: obstacle.id };
  return { type: COMMAND.WALK, x, y };
}
