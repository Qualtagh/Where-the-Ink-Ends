import { isStanding } from './combat.js';
import { EVENT } from './commands.js';
import { collect } from './drops.js';
import { isSettled } from './gate.js';
import { take } from './items.js';
import { OUTPOST_PLACE } from './outpost.js';
import { hasTileWithin } from './plan.js';
import { gainInsight, INSIGHT } from './skills.js';

export const QUEST = Object.freeze({ DONE: 'done', FAILED: 'failed' });

const ROUND_REACH = 3;
const MEMORIES = Object.freeze([
  'Did you come past the ruin in the south? My brother is there. Maybe you saw him.',
  'They\'re only bones now, all of them. I keep wondering if he\'d know me.',
  'There was a picture of the two of us, in a chest by his bed. It must be all that\'s left of who he was.',
  'If you go there, please don\'t hurt him.',
]);

export function talkOfBrother(world, sister) {
  if (world.grudge) return say(world, sister, 'Please leave me alone.');
  if (world.quests.brother === QUEST.FAILED) return say(world, sister, 'I don\'t want to talk. Please go.');
  if (!isGarrisonWhole(world)) return mourn(world, sister);
  if (world.quests.brother === QUEST.DONE) return say(world, sister, 'He still walks the same round as when he was alive. Maybe some of him remembers.');
  if (take(world.bag, 'portrait')) return giveScarf(world, sister);
  if (isSettled(world)) return say(world, sister, 'My brother is still out there. One day I\'ll go back for him.');
  say(world, sister, MEMORIES[sister.told % MEMORIES.length]);
  sister.told += 1;
}

function giveScarf(world, sister) {
  world.quests.brother = QUEST.DONE;
  gainInsight(world, INSIGHT.quest);
  collect(world, 'scarf', 1, sister.x, sister.y);
  say(world, sister, 'That\'s us... He kept it all this time. This was his scarf. I\'d like you to have it.');
}

function mourn(world, sister) {
  world.quests.brother = QUEST.FAILED;
  say(world, sister, 'I heard what happened in the ruin. One of them was my brother.');
}

function isGarrisonWhole(world) {
  const { plan, sentries } = OUTPOST_PLACE;
  return world.foes.filter((foe) => isStanding(foe) && foe.post && hasTileWithin(plan, spotOf(foe.post), ROUND_REACH)).length >= sentries.length;
}

function spotOf({ route: [[x, y]] }) {
  return { x, y };
}

function say(world, source, line) {
  world.events.push({ type: EVENT.SPOKE, source, line });
}
