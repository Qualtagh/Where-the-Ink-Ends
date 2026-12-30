import { isPeaceful } from './combat.js';
import { EVENT } from './commands.js';
import { take } from './items.js';
import { FOES } from './kinds.js';
import { isWatching, raiseAlarm } from './watch.js';

// What the people of the storehouse hold against the party. A wrong can be paid for, a death cannot.
export const GRUDGE = Object.freeze({ WRONG: 'wrong', DEATH: 'death' });

export const AMENDS = Object.freeze({ wood: 10, stone: 6 });

const EARSHOT = 2.2;

export function judge(world) {
  const { misdeeds } = world;
  world.misdeeds = [];
  for (const { spot, victim } of misdeeds) {
    const witness = victim ?? world.foes.find((foe) => isPeaceful(world, foe) && isWatching(world, foe, spot, EARSHOT));
    if (!witness) continue;
    if (isPeaceful(world, witness)) {
      world.grudge = GRUDGE.WRONG;
      world.events.push({ type: EVENT.SPOKE, source: witness, line: victim ? 'Help! To me!' : 'Thief!' });
      raiseAlarm(world, witness);
    }
    if (victim && victim.health <= 0) world.grudge = GRUDGE.DEATH;
  }
}

export function holdsAll(bag, goods) {
  return Object.entries(goods).every(([item, count]) => (bag[item] ?? 0) >= count);
}

export function spend(bag, goods) {
  for (const [item, count] of Object.entries(goods)) for (let i = 0; i < count; i += 1) take(bag, item);
}

export function makeAmends(world) {
  if (world.grudge === GRUDGE.DEATH) return 'Someone died there because of you. I can\'t mend that.';
  if (!holdsAll(world.bag, AMENDS)) return 'They call you a thief. Bring me ten wood and six stone, and I\'ll speak for you.';
  spend(world.bag, AMENDS);
  world.grudge = null;
  for (const foe of world.foes) if (FOES[foe.kind].people) foe.interest = 0;
  return 'I\'ll take this to them. Behave yourself next time.';
}
