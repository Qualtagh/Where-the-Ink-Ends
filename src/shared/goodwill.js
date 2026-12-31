import { isPeaceful } from './combat.js';
import { take } from './items.js';
import { FOES } from './kinds.js';
import { say } from './speech.js';
import { TEXT } from './texts.js';
import { witnessOf } from './theft.js';
import { raiseAlarm } from './watch.js';

// What the people of the storehouse hold against the party. A wrong can be paid for, a death cannot.
export const GRUDGE = Object.freeze({ WRONG: 'wrong', DEATH: 'death' });

export const AMENDS = Object.freeze({ wood: 10, stone: 6 });

export function judge(world) {
  const { misdeeds } = world;
  world.misdeeds = [];
  for (const { spot, victim, isDamage } of misdeeds) {
    const witness = victim ?? witnessOf(world, spot);
    if (!witness) continue;
    if (isPeaceful(world, witness)) {
      world.grudge = GRUDGE.WRONG;
      say(world, witness, cryOver(victim, isDamage));
      raiseAlarm(world, witness);
    }
    if (victim && victim.health <= 0) world.grudge = GRUDGE.DEATH;
  }
}

function cryOver(victim, isDamage) {
  if (victim) return TEXT.warden.attacked;
  return isDamage ? TEXT.warden.damaged : TEXT.warden.robbed;
}

export function holdsAll(bag, goods) {
  return Object.entries(goods).every(([item, count]) => (bag[item] ?? 0) >= count);
}

export function spend(bag, goods) {
  for (const [item, count] of Object.entries(goods)) for (let i = 0; i < count; i += 1) take(bag, item);
}

export function makeAmends(world) {
  if (world.grudge === GRUDGE.DEATH) return TEXT.elder.amends.impossible;
  if (!holdsAll(world.bag, AMENDS)) return TEXT.elder.amends.price;
  spend(world.bag, AMENDS);
  world.grudge = null;
  for (const foe of world.foes) if (FOES[foe.kind].people) foe.interest = 0;
  return TEXT.elder.amends.paid;
}
