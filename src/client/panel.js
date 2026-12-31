import { COMMAND } from '../shared/commands.js';
import { hasShield } from '../shared/second-action.js';
import { createChart } from './chart.js';
import { createCompany } from './company.js';
import { isTouchFirst } from './controls.js';
import { createDrag } from './drag.js';
import { dressPage } from './frame.js';
import { createExchange } from './exchange.js';
import { createHotbar } from './hotbar.js';
import { element, iconButton, MARK, setHidden, setShare, write } from './icons.js';
import { createInventory } from './inventory.js';
import { createSkills } from './skill-tree.js';
import { pointsLeft } from '../shared/skills.js';

export function createPanel(world, controls, tooltip, menu) {
  dressPage();
  const drag = createDrag();
  const hotbar = createHotbar(world, controls, tooltip);
  const turnTo = (page) => {
    const isShown = !page.view.hidden;
    for (const each of [inventory, skills]) each.view.hidden = true;
    page.view.hidden = isShown;
  };
  const bookmark = (text, key, mark, pageOf) => {
    const button = iconButton('glyph bookmark', text, () => turnTo(pageOf()), mark);
    tooltip.explain(button, () => ({ text, key }));
    return button;
  };
  const toSkills = bookmark('Skills', 'K', MARK.SKILLS, () => skills);
  const inventory = createInventory(world, controls, hotbar, drag, tooltip, toSkills);
  const skills = createSkills(world, controls, tooltip, bookmark('Inventory', 'I', MARK.BAG, () => inventory));
  const exchange = createExchange(world, controls, tooltip);
  const company = createCompany(world, controls, tooltip);
  const action = (text, key, press, mark) => {
    const button = iconButton('action glyph', text, press, mark);
    tooltip.explain(button, () => ({ text, key }));
    return button;
  };
  const waiting = iconButton('action glyph', 'Wait or follow', controls.toggleWaiting, MARK.CALL_BACK);
  tooltip.explain(waiting, () => ({ text: controls.isAnyoneWaiting() ? 'Call back' : 'Wait here', key: 'F' }));
  const sneak = action('Sneak', 'C', () => controls.send({ type: COMMAND.TOGGLE_SNEAK }), MARK.SNEAK);
  const autoAttack = action('Auto-attack', 'R', controls.toggleAutoAttack, MARK.AUTO_ATTACK);
  const second = createSecond(controls);
  const bag = action('Inventory', 'I', () => turnTo(skills.view.hidden ? inventory : skills), MARK.BAG);
  const crest = element('div', 'crest', waiting, sneak, autoAttack, ...(isTouchFirst() ? [second] : []), bag);
  const board = element(
    'div', 'board',
    element('div', 'band'),
    element('div', 'rows', hotbar.view, company.view),
    element('div', 'band'),
  );
  const chart = createChart(world);
  const panel = element('div', 'panel', chart.view, element('div', 'book', crest, board));
  const sky = iconButton('glyph', 'Day or night', () => controls.send({ type: COMMAND.TOGGLE_NIGHT }));
  tooltip.explain(sky, () => ({ text: world.night ? 'Day' : 'Night' }));
  menu.add(sky);
  const hud = element('div', 'hud', exchange.view, inventory.view, skills.view, panel);
  document.body.append(hud);
  hud.addEventListener('mousedown', (event) => event.preventDefault());

  controls.bind('KeyI', () => turnTo(inventory));
  controls.bind('KeyK', () => turnTo(skills));
  controls.bind('Escape', () => {
    inventory.view.hidden = true;
    skills.view.hidden = true;
    exchange.close();
    menu.close();
  });
  world.quick.forEach((_, index) => controls.bind(hotbar.keyOf(index), () => {
    const item = inventory.storedItemUnderPointer();
    if (item) hotbar.assign(index, item);
    else hotbar.use(index);
  }));

  return {
    update(seconds) {
      chart.update(seconds);
      write(sky, world.night ? MARK.NIGHT : MARK.DAY);
      setHidden(waiting, world.party.length === 1);
      company.update();
      hotbar.update();
      write(second, hasShield(world.hero) ? MARK.GUARD : MARK.HEAVY);
      setShare(second, world.hero.guarding ? 1 : world.hero.strain ?? 0);
      setShare(sneak, world.sneaking ? 1 : 0);
      setShare(waiting, controls.isAnyoneWaiting() ? 1 : 0);
      setShare(autoAttack, controls.attacksByItself() ? 1 : 0);
      for (const button of [bag, toSkills]) countPoints(button, pointsLeft(world));
      inventory.update();
      skills.update();
      exchange.update();
      tooltip.update(drag.isDragging());
    },
  };
}

function countPoints(button, points) {
  const text = points > 0 ? String(points) : '';
  if ((button.dataset.points ?? '') !== text) button.dataset.points = text;
}

function createSecond(controls) {
  const button = iconButton('action glyph', 'Hold: shield or heavy blow', () => {});
  button.addEventListener('pointerdown', (event) => {
    button.setPointerCapture(event.pointerId);
    controls.holdSecond(true);
  });
  for (const end of ['pointerup', 'pointercancel']) button.addEventListener(end, () => controls.holdSecond(false));
  return button;
}
