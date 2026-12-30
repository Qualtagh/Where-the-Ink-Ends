import { COMMAND } from '../shared/commands.js';
import { BRANCH, BRANCHES, isOpen, isWithinGrasp, knows, pointsLeft, progressOf, SKILLS } from '../shared/skills.js';
import { element, iconButton, MARK, picture, setShare, write } from './icons.js';

const SKILL_MARK = Object.freeze({
  might: '💪', quickness: '⚡', whirl: '🌀', hardiness: '❤', mending: '🌱', parry: '🛡', softStep: '👣', stillness: '🍃', ambush: '🗡',
  gathering: '🪵', sturdiness: '🧱', clockwork: '🏹', fireproof: '🧤', wildfire: '💥', scorching: '🔥', pack: '🐾', nineLives: '🐈', nightKin: '🐆',
});
const OPENED_BY = Object.freeze({
  [BRANCH.HANDS]: 'Opens when you build something', [BRANCH.FIRE]: 'Opens with a book left in an old wall', [BRANCH.BEASTS]: 'Opens with the friendship of an animal',
});

export function createSkills(world, controls, tooltip, toInventory) {
  let chosen = null;
  const press = (skill, { pointerType }) => {
    const isRead = pointerType !== 'touch' || chosen === skill;
    chosen = skill;
    if (isRead) controls.send({ type: COMMAND.LEARN, skill });
  };
  const branches = BRANCHES.map((branch) => createBranch(world, tooltip, branch, press, (name) => { chosen = name; }));
  const level = element('span', 'level');
  const growth = element('div', 'growth', element('div', 'grown'));
  const points = element('span', 'points');
  const words = element('p', 'meaning');
  const view = element(
    'section', 'inventory skills', toInventory,
    element('div', 'progress', level, growth, points),
    element('div', 'tree', ...branches.map((branch) => branch.view)),
    words,
  );
  view.hidden = true;
  tooltip.explain(growth, () => ({ text: 'Each level gives a point to spend here' }));
  return {
    view,
    update() {
      if (view.hidden) return;
      const { level: reached, share } = progressOf(world);
      const left = pointsLeft(world);
      write(level, String(reached));
      setShare(growth, share);
      write(points, '◆'.repeat(Math.min(6, left)));
      write(words, SKILLS[chosen]?.label ?? OPENED_BY[chosen] ?? '');
      for (const branch of branches) branch.update(left > 0, chosen);
    },
  };
}

function createBranch(world, tooltip, branch, press, choose) {
  const { name, skills, opensWith } = branch;
  const nodes = skills.map((skill) => {
    const { label } = SKILLS[skill];
    const button = iconButton('skill glyph', label, (event) => press(skill, event), SKILL_MARK[skill]);
    tooltip.explain(button, () => ({ text: label }));
    return { skill, button };
  });
  const key = opensWith ? iconButton('key', OPENED_BY[name], () => choose(name), picture(opensWith)) : element('div', 'key');
  if (opensWith) tooltip.explain(key, () => ({ text: OPENED_BY[name] }));
  const chain = () => element('span', 'chain', MARK.CHAIN);
  const view = element('div', 'branch', key, ...nodes.flatMap(({ button }, i) => (i === 0 ? [button] : [chain(), button])));
  return {
    view,
    update(hasPoints, chosen) {
      const opened = isOpen(world, branch);
      view.classList.toggle('closed', !opened);
      for (const { skill, button } of nodes) {
        button.classList.toggle('known', knows(world, skill));
        button.classList.toggle('near', hasPoints && isWithinGrasp(world, skill));
        button.classList.toggle('chosen', chosen === skill);
      }
    },
  };
}
