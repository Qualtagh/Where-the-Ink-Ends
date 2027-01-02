import { COMMAND } from '../shared/commands.js';
import { foeAt, inDanger, isBeyondHarm, isCover, isLeftForPeace, obstacleAt, usableAt } from '../shared/pointing.js';
import { canHarm } from '../shared/props.js';
import { covetedAt } from '../shared/theft.js';
import { thingById } from '../shared/simulation.js';

const ATTACK = Object.freeze({ isAttack: true, command: null });

export function startDeed(world, player, spotUnderFinger, send) {
  let deed = deedAt(world, player, spotUnderFinger());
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

// What a click does besides attacking: a command, or nothing where a blow would be in vain.
export function clickAt(world, player, { x, y }) {
  const isFighting = inDanger(world, player.hero);
  const thing = usableAt(world, x, y, player);
  if (thing && !(isFighting && isLeftForPeace(thing)) && !foeAt(world, x, y)) return { isAttack: false, command: { type: COMMAND.USE, targetId: thing.id } };
  if (thing || isFighting || foeAt(world, x, y)) return ATTACK;
  const command = goodsDeedAt(world, player, { x, y });
  return command || isBeyondHarm(world, player.hero, x, y) ? { isAttack: false, command } : ATTACK;
}

// Goods already reached for, by their mark, and goods that can only be broken.
function goodsDeedAt(world, player, { x, y }) {
  const onMark = covetedAt(player, x, y);
  if (onMark) return onMark;
  const obstacle = obstacleAt(world, x, y);
  return obstacle?.owned && canHarm(player.hero, obstacle) ? { type: COMMAND.FIGHT, targetId: obstacle.id } : null;
}

function deedAt(world, player, { x, y }) {
  const foe = foeAt(world, x, y);
  if (foe) return { type: COMMAND.FIGHT, targetId: foe.id };
  const thing = usableAt(world, x, y, player);
  // Whoever sneaks into the wheat means to hide in it, and whoever runs past a friend in a fight means to run.
  if (thing && !(player.sneaking && isCover(thing)) && !(thing.player && inDanger(world, player.hero))) return { type: COMMAND.USE, targetId: thing.id };
  const onMark = covetedAt(player, x, y);
  if (onMark) return onMark;
  const obstacle = obstacleAt(world, x, y);
  if (obstacle && canHarm(player.hero, obstacle)) return { type: COMMAND.FIGHT, targetId: obstacle.id };
  return { type: COMMAND.WALK, x, y };
}
