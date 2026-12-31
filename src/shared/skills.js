import { EVENT } from './commands.js';
import { isSettled } from './gate.js';
import { wearGear } from './gear.js';
import { FOES, isAnimal, PARTY } from './kinds.js';

export const BRANCH = Object.freeze({ ARMS: 'arms', BODY: 'body', SHADOW: 'shadow', HANDS: 'hands', FIRE: 'fire', BEASTS: 'beasts' });

// Each skill of a branch asks for the one before it.
export const BRANCHES = Object.freeze([
  { name: BRANCH.ARMS, skills: ['might', 'quickness', 'whirl'] },
  { name: BRANCH.BODY, skills: ['hardiness', 'mending', 'parry'] },
  { name: BRANCH.SHADOW, skills: ['softStep', 'stillness', 'ambush'] },
  { name: BRANCH.HANDS, skills: ['gathering', 'sturdiness', 'clockwork'], opensWith: 'wall' },
  { name: BRANCH.FIRE, skills: ['fireproof', 'wildfire', 'scorching'], opensWith: 'books', secret: true },
  { name: BRANCH.BEASTS, skills: ['pack', 'nineLives', 'nightKin'], opensWith: 'dog' },
]);

const ROWS = Math.max(...BRANCHES.map(({ skills }) => skills.length));

export const SKILLS = Object.freeze({
  might: { label: 'Stronger attacks', gives: { might: 0.15 } },
  quickness: { label: 'Faster attacks', gives: { quick: 0.15 } },
  whirl: { label: 'Heavy blow hits all around' },
  hardiness: { label: 'More health', gives: { health: 0.25 } },
  mending: { label: 'Heal in a fight', gives: { mends: 0.4 } },
  parry: { label: 'Easier to daze with a shield' },
  softStep: { label: 'Faster sneaking' },
  stillness: { label: 'Harder to notice', gives: { hush: 0.6 } },
  ambush: { label: 'Double harm to the unaware' },
  gathering: { label: 'More wood, stone and cloth' },
  sturdiness: { label: 'Sturdier buildings' },
  clockwork: { label: 'Faster turrets' },
  fireproof: { label: 'Half harm from fire' },
  wildfire: { label: 'Wider bombs and fireballs' },
  scorching: { label: 'Fire hurts foes more' },
  pack: { label: 'Stronger, healthier pets', beasts: { might: 0.35, health: 0.35 } },
  nineLives: { label: 'Fallen pets get up' },
  nightKin: { label: 'Panthers leave you alone' },
});

export const INSIGHT = Object.freeze({ nest: 30, friend: 20, chamber: 10, quest: 40 });
const HEALTH_PER_INSIGHT = 4;
const FIRST_LEVEL = 20;
const LEVEL_GROWTH = 12;
const TOP_LEVEL = Object.keys(SKILLS).length + 1;

export function knows(world, skill) {
  return world.learned.includes(skill);
}

export function progressOf({ insight }) {
  let level = 1;
  let left = insight;
  while (level < TOP_LEVEL && left >= costOf(level)) {
    left -= costOf(level);
    level += 1;
  }
  return { level, share: level === TOP_LEVEL ? 1 : left / costOf(level) };
}

function costOf(level) {
  return FIRST_LEVEL + LEVEL_GROWTH * (level - 1);
}

export function pointsLeft(world) {
  return progressOf(world).level - 1 - world.learned.length;
}

export function isOpen(world, { name, opensWith }) {
  if (!opensWith || world.opened.includes(name)) return true;
  if (name === BRANCH.BEASTS) return world.party.some(({ kind }) => isAnimal(kind));
  return name === BRANCH.FIRE && world.party.some(({ kind }) => kind === 'scribe');
}

// Fire is a secret until it is found. The other branches show what would open them.
export function isBranchShown(world, branch) {
  return !branch.secret || isOpen(world, branch);
}

// In the village by the blank there is only the first of each branch to learn. The calm land leaves time for the rest.
export function rowsShown(world) {
  return isSettled(world) ? ROWS : 1;
}

export function openBranch(world, name) {
  if (!world.opened.includes(name)) world.opened.push(name);
}

export function isWithinGrasp(world, skill) {
  const branch = BRANCHES.find(({ skills }) => skills.includes(skill));
  if (!branch || knows(world, skill) || !isOpen(world, branch)) return false;
  const row = branch.skills.indexOf(skill);
  const before = branch.skills[row - 1];
  return row < rowsShown(world) && (before === undefined || knows(world, before));
}

export function learn(world, skill) {
  if (pointsLeft(world) <= 0 || !isWithinGrasp(world, skill)) return;
  world.learned.push(skill);
  for (const member of [...world.party, ...world.strangers]) train(world, member);
}

export function train(world, member) {
  const kind = PARTY.find((entry) => entry.kind === member.kind);
  const training = {};
  for (const skill of world.learned) {
    const { gives, beasts } = SKILLS[skill];
    for (const [quality, amount] of Object.entries({ ...gives, ...(isAnimal(member.kind) ? beasts : {}) })) training[quality] = (training[quality] ?? 0) + amount;
  }
  member.training = training;
  const maxHealth = kind.health * (1 + (training.health ?? 0));
  if (member.health > 0) member.health += Math.max(0, maxHealth - member.maxHealth);
  member.maxHealth = maxHealth;
  wearGear(member, member.gear);
}

export function gainInsight(world, amount) {
  const { level } = progressOf(world);
  world.insight += amount;
  if (progressOf(world).level > level) world.events.push({ type: EVENT.WISER, member: world.hero });
}

export function learnFromFall(world, { kind }) {
  if (!FOES[kind].people) gainInsight(world, Math.ceil(FOES[kind].health / HEALTH_PER_INSIGHT));
}
