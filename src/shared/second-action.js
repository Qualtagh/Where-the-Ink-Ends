import { attack } from './combat.js';
import { ITEMS } from './items.js';

export const CHARGE_SECONDS = 0.7;
export const SECOND_PACE = 0.5;
const FORCE = 3;

export function hasShield({ gear }) {
  return ITEMS[gear.offhand]?.guards === true;
}

// Held with a shield it covers the front; held without one it gathers strength, and letting go strikes.
export function readySecondAction(member, dt) {
  if (hasShield(member)) {
    member.guardedFor = member.guarding ? member.guardedFor + dt : 0;
    member.guarding = true;
    member.strain = 0;
    return;
  }
  member.guarding = false;
  member.strain = Math.min(1, (member.strain ?? 0) + dt / CHARGE_SECONDS);
}

export function endSecondAction(world, member, goal) {
  const isReady = member.strain >= 1;
  member.guarding = false;
  member.strain = 0;
  if (isReady && goal) attack(world, member, goal, null, FORCE);
}
