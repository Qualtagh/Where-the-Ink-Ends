import { isStanding } from './combat.js';
import { EVENT } from './commands.js';
import { collect } from './drops.js';
import { isSettled } from './gate.js';
import { take } from './items.js';
import { OUTPOST_PLACE } from './outpost.js';
import { hasTileWithin } from './plan.js';
import { gainInsight, INSIGHT } from './skills.js';
import { addProp } from './props.js';

export const QUEST = Object.freeze({ HEARD: 'heard', TAKEN: 'taken', DONE: 'done', FAILED: 'failed' });

const BESIDE_THE_BED = Object.freeze({ x: 66.3, y: 49.3 });
const ROUND_REACH = 3;

export function talkOfBrother(world, sister) {
  if (world.grudge) return say(world, sister, 'Leave us alone.');
  const isTooLate = isSettled(world) && !world.bag.portrait && ['unheard', QUEST.HEARD, QUEST.TAKEN].includes(world.quests.brother ?? 'unheard');
  if (isTooLate) return say(world, sister, 'My brother is still out there. One day I\'ll go back for him.');
  return answers[world.quests.brother ?? 'unheard'](world, sister);
}

const answers = {
  unheard(world, sister) {
    if (!isGarrisonWhole(world)) return mourn(world, sister);
    world.quests.brother = QUEST.HEARD;
    return say(world, sister, 'Those bone soldiers in the ruin were people once. One of them is my brother.');
  },
  [QUEST.HEARD](world, sister) {
    if (!isGarrisonWhole(world)) return mourn(world, sister);
    world.quests.brother = QUEST.TAKEN;
    addProp(world, { kind: 'chest', ...BESIDE_THE_BED, holds: { portrait: 1 } });
    return say(world, sister, 'He keeps a picture of us by his bed. Bring it to me. But please, don\'t kill any of them.');
  },
  [QUEST.TAKEN](world, sister) {
    if (!isGarrisonWhole(world)) return mourn(world, sister);
    if (!take(world.bag, 'portrait')) return say(world, sister, 'The picture is by his bed, in the ruin. Nobody has to die for it.');
    world.quests.brother = QUEST.DONE;
    gainInsight(world, INSIGHT.quest);
    collect(world, 'scarf', 1, sister.x, sister.y);
    return say(world, sister, 'He still has it... Take his scarf. Nobody ever heard him coming.');
  },
  [QUEST.DONE](world, sister) {
    return say(world, sister, 'He walks the same round he walked when he was alive. I think some of him is still there.');
  },
  [QUEST.FAILED](world, sister) {
    return say(world, sister, 'I have nothing more to say to you.');
  },
};

function mourn(world, sister) {
  world.quests.brother = QUEST.FAILED;
  say(world, sister, 'I heard about the ruin. One of those you killed was my brother.');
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
