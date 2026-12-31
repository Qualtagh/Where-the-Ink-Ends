import { COMMAND } from '../shared/commands.js';
import { BRANCH, BRANCHES, isBranchShown, isOpen, isWithinGrasp, knows, pointsLeft, progressOf, rowsShown, SKILLS } from '../shared/skills.js';
import { element, iconButton, MARK, picture, setHidden, setShare, write } from './icons.js';

const SKILL_MARK = Object.freeze({
  might: '💪', quickness: '⚡', whirl: '🌀', hardiness: '❤', mending: '🌱', parry: '🛡', softStep: '👣', stillness: '🍃', ambush: '🗡',
  gathering: '🪵', sturdiness: '🧱', clockwork: '🏹', fireproof: '🧤', wildfire: '💥', scorching: '🔥', pack: '🐾', nineLives: '🐈', nightKin: '🐆',
});
const OPENED_BY = Object.freeze({
  [BRANCH.HANDS]: 'Build something', [BRANCH.FIRE]: 'Find a book in a ruin', [BRANCH.BEASTS]: 'Tame a pet',
});

export function createSkills(world, controls, tooltip) {
  let chosen = null;
  // The first press tells what a skill is, and the second one learns it.
  const press = (skill) => {
    if (chosen === skill) controls.send({ type: COMMAND.LEARN, skill });
    chosen = skill;
  };
  const branches = BRANCHES.map((branch) => createBranch(world, tooltip, branch, press, (name) => { chosen = name; }));
  const level = element('span', 'level');
  const growth = element('div', 'growth', element('div', 'grown'));
  const points = element('span', 'points');
  const words = element('p', 'meaning');
  const view = element(
    'section', 'inventory skills',
    element('div', 'progress', level, growth, points),
    element('div', 'tree', ...branches.map((branch) => branch.view)),
    words,
  );
  view.hidden = true;
  tooltip.explain(level, () => ({ text: 'Level' }));
  tooltip.explain(growth, () => ({ text: 'Next point' }));
  tooltip.explain(points, () => ({ text: 'Points to spend' }));
  return {
    view,
    update() {
      if (view.hidden) return;
      const { level: reached, share } = progressOf(world);
      const left = pointsLeft(world);
      write(level, String(reached));
      setShare(growth, share);
      write(points, `${MARK.POINT} ${left}`);
      points.classList.toggle('none', left === 0);
      write(words, SKILLS[chosen]?.label ?? OPENED_BY[chosen] ?? '');
      for (const branch of branches) branch.update(left > 0, chosen);
    },
  };
}

function createBranch(world, tooltip, branch, press, choose) {
  const { name, skills, opensWith } = branch;
  const nodes = skills.map((skill, row) => {
    const { label } = SKILLS[skill];
    const button = iconButton('skill glyph', label, () => press(skill), SKILL_MARK[skill]);
    tooltip.explain(button, () => ({ text: label }));
    return { skill, button, parts: row === 0 ? [button] : [element('span', 'chain', MARK.CHAIN), button] };
  });
  const key = opensWith ? iconButton('key', OPENED_BY[name], () => choose(name), picture(opensWith)) : element('div', 'key');
  if (opensWith) tooltip.explain(key, () => ({ text: OPENED_BY[name] }));
  const view = element('div', 'branch', key, ...nodes.flatMap(({ parts }) => parts));
  return {
    view,
    update(hasPoints, chosen) {
      setHidden(view, !isBranchShown(world, branch));
      view.classList.toggle('closed', !isOpen(world, branch));
      const rows = rowsShown(world);
      nodes.forEach(({ skill, button, parts }, row) => {
        for (const part of parts) setHidden(part, row >= rows);
        const isAvailable = isWithinGrasp(world, skill);
        button.classList.toggle('known', knows(world, skill));
        button.classList.toggle('available', isAvailable);
        button.classList.toggle('chosen', chosen === skill);
        button.classList.toggle('inviting', chosen === skill && isAvailable && hasPoints);
      });
    },
  };
}
