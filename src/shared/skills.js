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
  might: { gives: { might: 0.15 } },
  quickness: { gives: { quick: 0.15 } },
  whirl: {},
  hardiness: { gives: { health: 0.25 } },
  mending: { gives: { mends: 0.4 } },
  parry: {},
  softStep: {},
  stillness: { gives: { hush: 0.6 } },
  ambush: {},
  gathering: {},
  sturdiness: {},
  clockwork: {},
  fireproof: {},
  wildfire: {},
  scorching: {},
  pack: { beasts: { might: 0.35, health: 0.35 } },
  nineLives: {},
  nightKin: {},
});

export const INSIGHT = Object.freeze({ nest: 30, friend: 20, chamber: 10, quest: 40 });
const HEALTH_PER_INSIGHT = 4;
const FIRST_LEVEL = 20;
const LEVEL_GROWTH = 12;
const TOP_LEVEL = Object.keys(SKILLS).length + 1;

export function knows(player, skill) {
  return player.learned.includes(skill);
}

// Some skills help everyone who plays together: whoever gathers, throws or builds.
export function anyoneKnows(world, skill) {
  return world.players.some((player) => knows(player, skill));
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

export function pointsLeft(player) {
  return progressOf(player).level - 1 - player.learned.length;
}

export function isOpen(player, { name, opensWith, skills }) {
  if (!opensWith || player.opened.includes(name) || skills.some((skill) => knows(player, skill))) return true;
  if (name === BRANCH.BEASTS) return player.party.some(({ kind }) => isAnimal(kind));
  return name === BRANCH.FIRE && player.party.some(({ kind }) => kind === 'scribe');
}

// Fire is a secret until it is found. The other branches show what would open them.
export function isBranchShown(player, branch) {
  return !branch.secret || isOpen(player, branch);
}

// In the village by the blank there is only the first of each branch to learn. The calm land leaves time for the rest.
export function rowsShown(world) {
  return isSettled(world) ? ROWS : 1;
}

export function openBranch({ opened }, name) {
  if (!opened.includes(name)) opened.push(name);
}

export function isWithinGrasp(world, player, skill) {
  const branch = BRANCHES.find(({ skills }) => skills.includes(skill));
  if (!branch || knows(player, skill) || !isOpen(player, branch)) return false;
  const row = branch.skills.indexOf(skill);
  const before = branch.skills[row - 1];
  return row < rowsShown(world) && (before === undefined || knows(player, before));
}

export function learn(world, player, skill) {
  if (pointsLeft(player) <= 0 || !isWithinGrasp(world, player, skill)) return;
  player.learned.push(skill);
  for (const member of player.party) train(player, member);
}

export function train(player, member) {
  const kind = PARTY.find((entry) => entry.kind === member.kind);
  const training = {};
  for (const skill of player.learned) {
    const { gives, beasts } = SKILLS[skill];
    for (const [quality, amount] of Object.entries({ ...gives, ...(isAnimal(member.kind) ? beasts : {}) })) training[quality] = (training[quality] ?? 0) + amount;
  }
  member.training = training;
  const maxHealth = kind.health * (1 + (training.health ?? 0));
  if (member.health > 0) member.health += Math.max(0, maxHealth - member.maxHealth);
  member.maxHealth = maxHealth;
  wearGear(member, member.gear);
}

// Whoever comes under other skills is neither healed nor harmed by that.
export function retrain(player, member) {
  const { health } = member;
  train(player, member);
  member.health = Math.min(health, member.maxHealth);
}

// Whatever one player does teaches everyone who plays along.
export function gainInsight(world, amount) {
  for (const player of world.players) {
    const { level } = progressOf(player);
    player.insight += amount;
    if (progressOf(player).level > level) world.events.push({ type: EVENT.WISER, member: player.hero });
  }
}

export function learnFromFall(world, { kind }) {
  if (!FOES[kind].people && !FOES[kind].gentle) gainInsight(world, Math.ceil(FOES[kind].health / HEALTH_PER_INSIGHT));
}
