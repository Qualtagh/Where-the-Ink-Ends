import { COMMAND, ORDER } from '../shared/commands.js';
import { isFood, isWeapon, ITEMS } from '../shared/items.js';
import { nextMeal, SLOW_SECONDS } from '../shared/simulation.js';
import { createBag, createShelf } from './bag.js';
import { portraitOf } from './draw/figures.js';
import { element, iconButton, MARK, picture, setHidden, write } from './icons.js';

const PORTRAIT = 64;
const HELD_ICON = 30;
const ACTION_ICON = 38;
const LIFE_MARKS = 7;
const FAINT = 0.35;
const TASK_MARK = Object.freeze({
  [ORDER.FOLLOW]: '', [ORDER.HOLD]: MARK.HOLD, [ORDER.STRIKE]: MARK.STRIKE, [ORDER.FETCH]: MARK.FETCH,
});
const HAND_WEAPONS = Object.keys(ITEMS).filter(isWeapon);
const ANY_FOOD = Object.keys(ITEMS).find(isFood);

export function createPanel(world, stage, controls) {
  const bag = createBag(world, controls);
  const sheets = [bag];
  const closeSheets = (except) => {
    for (const sheet of sheets) if (sheet !== except) sheet.close();
  };
  const toggleSheet = (sheet) => {
    closeSheets(sheet);
    sheet.toggle();
  };
  const toggleBag = () => toggleSheet(bag);
  const cards = world.party.map((member, slot) => createCard(world, controls, member, slot, toggleSheet));
  for (const { rack } of cards) if (rack) sheets.push(rack);
  const actions = createActions(world, controls, toggleBag);
  const panel = element('div', 'panel', bag.view, ...cards.map(({ view }) => view), actions.view);
  panel.addEventListener('mousedown', (event) => event.preventDefault());
  const sky = iconButton('sky glyph', 'Switch between day and night', () => { stage.night = !stage.night; });
  document.body.append(panel, sky);

  controls.bind('KeyI', toggleBag);
  controls.bind('Tab', toggleBag);
  controls.bind('Escape', () => closeSheets());

  return {
    update() {
      write(sky, stage.night ? MARK.NIGHT : MARK.DAY);
      for (const card of cards) card.update();
      actions.update();
      bag.update();
    },
  };
}

function createCard(world, controls, member, slot, toggleSheet) {
  const face = iconButton(
    'face',
    slot === 0 ? 'Choose everyone (Q)' : `Choose this companion (${slot})`,
    () => controls.choose(slot),
    picture(portraitOf(member.kind), PORTRAIT),
  );
  const life = element('span', 'life');
  const task = iconButton('task glyph', 'Call back', () => controls.send({ type: COMMAND.FOLLOW, slots: [slot] }));
  const view = element('div', 'member', face, life, task);
  const hand = member.armed ? createHand(world, controls, member, slot, toggleSheet) : null;
  if (hand) view.append(hand.arm, hand.rack.view);

  return {
    view,
    rack: hand?.rack,
    update() {
      const fallen = member.health <= 0;
      const filled = Math.ceil((fallen ? member.revival : member.health / member.maxHealth) * LIFE_MARKS);
      write(life, '▰'.repeat(filled) + '▱'.repeat(LIFE_MARKS - filled));
      write(task, TASK_MARK[member.order.type]);
      setHidden(task, member.order.type === ORDER.FOLLOW);
      view.classList.toggle('chosen', member === world.hero || member.selected);
      view.classList.toggle('fallen', fallen);
      hand?.update();
    },
  };
}

function createHand(world, controls, member, slot, toggleSheet) {
  const rack = createShelf('rack', world.bag, HAND_WEAPONS, (item) => () => {
    controls.send({ type: COMMAND.EQUIP, slot, item });
    rack.close();
  });
  const hasSpare = () => HAND_WEAPONS.some((item) => world.bag[item] > 0);
  const arm = iconButton('arm', '', () => {
    if (hasSpare()) toggleSheet(rack);
  });
  let shown = null;
  return {
    arm,
    rack,
    update() {
      if (!hasSpare()) rack.close();
      rack.update();
      if (shown === member.weapon) return;
      shown = member.weapon;
      arm.replaceChildren(picture(shown, HELD_ICON));
      arm.title = ITEMS[shown].label;
    },
  };
}

function createActions(world, controls, toggleBag) {
  const callBack = iconButton('action glyph', 'Call everyone back (F)', controls.callEveryoneBack, MARK.CALL_BACK);
  const mealIcon = element('span', 'meal');
  const mealCount = element('span', 'count');
  const eat = iconButton('action', 'Eat to heal the most hurt (H)', () => controls.send({ type: COMMAND.EAT }), mealIcon, mealCount);
  const slow = iconButton('action glyph', 'Slow time (Space)', () => controls.send({ type: COMMAND.TOGGLE_SLOW }), MARK.SLOW);
  const open = iconButton('action glyph', 'Open the bag (I)', toggleBag, MARK.BAG);
  let shownMeal = null;

  return {
    view: element('div', 'actions', callBack, eat, slow, open),
    update() {
      const best = nextMeal(world);
      const meal = best ?? shownMeal ?? ANY_FOOD;
      if (meal !== shownMeal) {
        shownMeal = meal;
        mealIcon.replaceChildren(picture(meal, ACTION_ICON));
      }
      write(mealCount, best ? String(world.bag[best]) : '');
      fade(eat, best ? 1 : FAINT);
      fade(slow, FAINT + (Math.max(0, world.slowLeft) / SLOW_SECONDS) * (1 - FAINT));
    },
  };
}

function fade(target, opacity) {
  const rounded = opacity.toFixed(2);
  if (target.dataset.opacity === rounded) return;
  target.dataset.opacity = rounded;
  target.style.opacity = rounded;
}
