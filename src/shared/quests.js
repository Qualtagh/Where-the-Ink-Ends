import { isStanding } from './combat.js';
import { collect } from './drops.js';
import { isSettled } from './gate.js';
import { take } from './items.js';
import { gainInsight, INSIGHT } from './skills.js';
import { say } from './speech.js';
import { TEXT } from './texts.js';

export const QUEST = Object.freeze({ DONE: 'done', FAILED: 'failed' });

const EARSHOT = 9;
const MUTTER_PAUSE = 8;
const CRY_PAUSE = 3;

export function talkToSister(world, player, sister) {
  const { quests } = world;
  const lines = TEXT.sister;
  if (world.grudge) return say(world, sister, lines.grudge);
  if (quests.brother === QUEST.FAILED) return tellInTurn(world, sister, lines.mourning, 'mourned');
  if (quests.brother !== QUEST.DONE && take(player.bag, 'portrait')) return giveScarf(world, player, sister);
  if (sister.told > 0 && quests.brotherHeard && !quests.sisterToldOfHim) {
    quests.sisterToldOfHim = true;
    return say(world, sister, lines.saysMyName);
  }
  const isDone = quests.brother === QUEST.DONE;
  if (isSettled(world)) return tellInTurn(world, sister, [isDone ? lines.thankful : lines.tooLate, ...lines.settled], 'sisterSettled');
  if (isDone) return say(world, sister, lines.thankful);
  say(world, sister, lines.memories[sister.told % lines.memories.length]);
  sister.told += 1;
}

export function talkToBrother(world, player, brother) {
  world.quests.brotherHeard = true;
  brother.quietUntil = world.time + MUTTER_PAUSE;
  if (player.bag.portrait) return say(world, brother, TEXT.brother.seesPicture);
  tellInTurn(world, brother, TEXT.brother.answers, 'brotherAnswered');
}

// Of all the soldiers of the ruin only he still speaks, so that whoever comes near can tell that he is not like the others.
export function listenToBrother(world) {
  const brother = world.foes.find(({ kind, blanked }) => kind === 'brother' && !blanked);
  if (!brother) return;
  if (!isStanding(brother)) {
    world.quests.brother = QUEST.FAILED;
    say(world, brother, TEXT.brother.lastWord);
    return;
  }
  if (brother.hurt > 0 && world.time >= (brother.criesAgainAt ?? 0)) {
    brother.criesAgainAt = world.time + CRY_PAUSE;
    brother.quietUntil = world.time + MUTTER_PAUSE;
    say(world, brother, TEXT.brother.hurt);
    return;
  }
  if (world.time < (brother.quietUntil ?? 0) || !world.party.some((member) => isStanding(member) && Math.hypot(member.x - brother.x, member.y - brother.y) < EARSHOT)) return;
  world.quests.brotherHeard = true;
  brother.quietUntil = world.time + MUTTER_PAUSE;
  tellInTurn(world, brother, TEXT.brother.mutters, 'brotherMuttered');
}

function tellInTurn(world, person, lines, counter) {
  const told = world.quests[counter] ?? 0;
  world.quests[counter] = told + 1;
  say(world, person, lines[told % lines.length]);
}

function giveScarf(world, player, sister) {
  world.quests.brother = QUEST.DONE;
  gainInsight(world, INSIGHT.quest);
  collect(world, player, 'scarf', 1, sister.x, sister.y);
  say(world, sister, TEXT.sister.scarf);
  sister.told += 1;
}
