import { isPeaceful } from './combat.js';
import { COMMAND, ORDER } from './commands.js';
import { heightOf, PROP_KINDS, USE } from './props.js';
import { isWatching } from './watch.js';

const TAKING = new Set([USE.OPEN, USE.GATHER, USE.TAKE]);
const EARSHOT = 2.2;
const SECOND_THOUGHT_SECONDS = 0.4;
const ARM_LENGTH = 3.5;
const ASIDE = 1.3;
// The hero stands beside small things, and the mark must not hide him.
const HEADROOM = 2;

export const MARK_SIZE = Object.freeze({ width: 2.1, height: 1.1, lift: 0.1 });

function isTakeable({ kind }) {
  return TAKING.has(PROP_KINDS[kind]?.use);
}

export function isTaking(thing) {
  return thing.owned === true && isTakeable(thing);
}

export function witnessOf(world, spot) {
  return world.foes.find((foe) => isPeaceful(world, foe) && isWatching(world, foe, spot, EARSHOT)) ?? null;
}

// A stray touch makes nobody a thief: the first command only reaches for another's goods, and the same one again takes or breaks them.
export function isMeant(world, player, thing, by) {
  const isWrong = by === COMMAND.USE ? isTaking(thing) : thing.owned === true;
  const { coveted } = player;
  if (!isWrong || world.grudge) {
    player.coveted = null;
    return true;
  }
  if (coveted?.thing !== thing || coveted.by !== by) {
    player.coveted = { thing, by, since: world.time };
    return false;
  }
  if (world.time - coveted.since < SECOND_THOUGHT_SECONDS) return false;
  player.coveted = null;
  return true;
}

export function isBeside({ x, y }, thing) {
  return Math.hypot(thing.x - x, thing.y - y) < ASIDE;
}

export function thinkBetter(world, player) {
  if (!player.coveted) return;
  const { hero, coveted: { thing } } = player;
  const isWalkingThere = hero.order.type === ORDER.GO;
  const isInReach = Math.hypot(thing.x - hero.x, thing.y - hero.y) < ARM_LENGTH;
  if (thing.health <= 0 || thing.opened || thing.blanked || world.grudge || (!isWalkingThere && !isInReach)) player.coveted = null;
}

export function markSpot(thing) {
  return { x: thing.x, y: thing.y - Math.max(HEADROOM, heightOf(thing)) - MARK_SIZE.lift };
}

export function covetedAt({ coveted }, x, y) {
  if (!coveted) return null;
  const { thing, by } = coveted;
  const spot = markSpot(thing);
  const isOnMark = Math.abs(x - spot.x) < MARK_SIZE.width / 2 && y < spot.y && y > spot.y - MARK_SIZE.height;
  return isOnMark ? { type: by, targetId: thing.id } : null;
}
