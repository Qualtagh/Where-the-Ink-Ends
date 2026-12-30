import { EVENT } from './commands.js';
import { wearGear } from './gear.js';
import { FOES, isAnimal, PARTY } from './kinds.js';

export const BRANCH = Object.freeze({ ARMS: 'arms', BODY: 'body', SHADOW: 'shadow', HANDS: 'hands', FIRE: 'fire', BEASTS: 'beasts' });

// Each skill of a branch asks for the one before it.
export const BRANCHES = Object.freeze([
  { name: BRANCH.ARMS, skills: ['might', 'quickness', 'whirl'] },
  { name: BRANCH.BODY, skills: ['hardiness', 'mending', 'parry'] },
  { name: BRANCH.SHADOW, skills: ['softStep', 'stillness', 'ambush'] },
  { name: BRANCH.HANDS, skills: ['gathering', 'sturdiness', 'clockwork'], opensWith: 'wall' },
  { name: BRANCH.FIRE, skills: ['fireproof', 'wildfire', 'scorching'], opensWith: 'books' },
  { name: BRANCH.BEASTS, skills: ['pack', 'nineLives', 'nightKin'], opensWith: 'dog' },
]);

export const SKILLS = Object.freeze({
  might: { label: 'Every blow and shot does more harm', gives: { might: 0.15 } },
  quickness: { label: 'Strike and shoot more often', gives: { quick: 0.15 } },
  whirl: { label: 'A heavy blow strikes all around' },
  hardiness: { label: 'Everyone has more health', gives: { health: 0.25 } },
  mending: { label: 'Wounds close by themselves, even in a fight', gives: { mends: 0.4 } },
  parry: { label: 'A shield can be raised earlier and still daze the attacker' },
  softStep: { label: 'Sneak almost as fast as you walk' },
  stillness: { label: 'Sentries are slower to notice anyone', gives: { hush: 0.6 } },
  ambush: { label: 'A blow against one who suspects nothing does twice the harm' },
  gathering: { label: 'Get more out of all that is chopped and broken' },
  sturdiness: { label: 'What you build lasts twice as long' },
  clockwork: { label: 'Turrets shoot faster' },
  fireproof: { label: 'Fire hurts everyone half as much' },
  wildfire: { label: 'Bombs and fireballs reach farther' },
  scorching: { label: 'Fire does more harm to foes' },
  pack: { label: 'Animals are stronger and healthier', beasts: { might: 0.35, health: 0.35 } },
  nineLives: { label: 'Fallen animals get up by themselves' },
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

export function openBranch(world, name) {
  if (!world.opened.includes(name)) world.opened.push(name);
}

export function isWithinGrasp(world, skill) {
  const branch = BRANCHES.find(({ skills }) => skills.includes(skill));
  if (!branch || knows(world, skill) || !isOpen(world, branch)) return false;
  const before = branch.skills[branch.skills.indexOf(skill) - 1];
  return before === undefined || knows(world, before);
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
