import { isStanding } from './combat.js';
import { collect } from './drops.js';
import { isSettled } from './gate.js';
import { take } from './items.js';
import { OUTPOST_PLACE } from './outpost.js';
import { hasTileWithin } from './plan.js';
import { gainInsight, INSIGHT } from './skills.js';
import { say } from './speech.js';
import { TEXT } from './texts.js';

export const QUEST = Object.freeze({ DONE: 'done', FAILED: 'failed' });

const ROUND_REACH = 3;

export function talkOfBrother(world, sister) {
  if (world.grudge) return say(world, sister, TEXT.sister.grudge);
  if (world.quests.brother === QUEST.FAILED) return say(world, sister, TEXT.sister.mourning);
  if (!isGarrisonWhole(world)) return mourn(world, sister);
  if (world.quests.brother === QUEST.DONE) return say(world, sister, TEXT.sister.thankful);
  if (take(world.bag, 'portrait')) return giveScarf(world, sister);
  if (isSettled(world)) return say(world, sister, TEXT.sister.tooLate);
  say(world, sister, TEXT.sister.memories[sister.told % TEXT.sister.memories.length]);
  sister.told += 1;
}

function giveScarf(world, sister) {
  world.quests.brother = QUEST.DONE;
  gainInsight(world, INSIGHT.quest);
  collect(world, 'scarf', 1, sister.x, sister.y);
  say(world, sister, TEXT.sister.scarf);
}

function mourn(world, sister) {
  world.quests.brother = QUEST.FAILED;
  say(world, sister, TEXT.sister.news);
}

function isGarrisonWhole(world) {
  const { plan, sentries } = OUTPOST_PLACE;
  return world.foes.filter((foe) => isStanding(foe) && foe.post && hasTileWithin(plan, spotOf(foe.post), ROUND_REACH)).length >= sentries.length;
}

function spotOf({ route: [[x, y]] }) {
  return { x, y };
}
