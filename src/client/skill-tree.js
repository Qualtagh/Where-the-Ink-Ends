import { COMMAND } from '../shared/commands.js';
import { BRANCHES, isBranchShown, isOpen, isWithinGrasp, knows, pointsLeft, progressOf, rowsShown } from '../shared/skills.js';
import { TEXT } from '../shared/texts.js';
import { isTouchFirst } from './controls.js';
import { element, iconButton, MARK, picture, setHidden, setShare, write } from './icons.js';

const SKILL_MARK = Object.freeze({
  might: '💪', quickness: '⚡', whirl: '🌀', hardiness: '❤', mending: '🌱', parry: '🛡', softStep: '👣', stillness: '🍃', ambush: '🗡',
  gathering: '🪵', sturdiness: '🧱', clockwork: '🏹', fireproof: '🧤', wildfire: '💥', scorching: '🔥', pack: '🐾', nineLives: '🐈', nightKin: '🐆',
});

const meanings = isTouchFirst() ? { ...TEXT.skills, ...TEXT.skillsByFinger } : TEXT.skills;

export function createSkills(world, player, controls, tooltip) {
  let chosen = null;
  // The first press tells what a skill is, and the second one learns it.
  const press = (skill) => {
    if (chosen === skill) controls.send({ type: COMMAND.LEARN, skill });
    chosen = skill;
  };
  const branches = BRANCHES.map((branch) => createBranch(world, player, tooltip, branch, press, (name) => { chosen = name; }));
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
  tooltip.explain(level, () => ({ text: TEXT.progress.level }));
  tooltip.explain(growth, () => ({ text: TEXT.progress.nextPoint }));
  tooltip.explain(points, () => ({ text: TEXT.progress.points }));
  return {
    view,
    update() {
      if (view.hidden) return;
      const { level: reached, share } = progressOf(player);
      const left = pointsLeft(player);
      write(level, String(reached));
      setShare(growth, share);
      write(points, `${MARK.POINT} ${left}`);
      points.classList.toggle('none', left === 0);
      write(words, meanings[chosen] ?? TEXT.branches[chosen] ?? '');
      for (const branch of branches) branch.update(left > 0, chosen);
    },
  };
}

function createBranch(world, player, tooltip, branch, press, choose) {
  const { name, skills, opensWith } = branch;
  const nodes = skills.map((skill, row) => {
    const label = meanings[skill];
    const button = iconButton('skill glyph', label, () => press(skill), SKILL_MARK[skill]);
    tooltip.explain(button, () => ({ text: label }));
    return { skill, button, parts: row === 0 ? [button] : [element('span', 'chain', MARK.CHAIN), button] };
  });
  const key = opensWith ? iconButton('key', TEXT.branches[name], () => choose(name), picture(opensWith)) : element('div', 'key');
  if (opensWith) tooltip.explain(key, () => ({ text: TEXT.branches[name] }));
  const view = element('div', 'branch', key, ...nodes.flatMap(({ parts }) => parts));
  return {
    view,
    update(hasPoints, chosen) {
      setHidden(view, !isBranchShown(player, branch));
      view.classList.toggle('closed', !isOpen(player, branch));
      const rows = rowsShown(world);
      nodes.forEach(({ skill, button, parts }, row) => {
        for (const part of parts) setHidden(part, row >= rows);
        const isAvailable = isWithinGrasp(world, player, skill);
        button.classList.toggle('known', knows(player, skill));
        button.classList.toggle('available', isAvailable);
        button.classList.toggle('chosen', chosen === skill);
        button.classList.toggle('inviting', chosen === skill && isAvailable && hasPoints);
      });
    },
  };
}
