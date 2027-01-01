import { isPeaceful } from './combat.js';
import { FOES } from './kinds.js';
import { canPay, pay } from './payment.js';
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

export function makeAmends(world, player) {
  if (world.grudge === GRUDGE.DEATH) return TEXT.elder.amends.impossible;
  if (!canPay(player, AMENDS)) return TEXT.elder.amends.price;
  pay(player, AMENDS);
  world.grudge = null;
  for (const foe of world.foes) if (FOES[foe.kind].people) foe.interest = 0;
  return TEXT.elder.amends.paid;
}
