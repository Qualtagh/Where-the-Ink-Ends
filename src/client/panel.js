import { COMMAND, ORDER } from '../shared/commands.js';
import { SLOW_SECONDS } from '../shared/simulation.js';
import { hasShield } from '../shared/second-action.js';
import { isTouchFirst } from './controls.js';
import { createDrag } from './drag.js';
import { portraitOf } from './draw/figures.js';
import { dressPage } from './frame.js';
import { createExchange } from './exchange.js';
import { createHotbar } from './hotbar.js';
import { element, iconButton, MARK, picture, setHidden, setShare, write } from './icons.js';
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
  const cards = [];
  const row = element('div', 'compartment cards');
  const welcomeNewcomers = () => {
    for (const [slot, member] of [...world.party.entries()].slice(cards.length)) {
      const card = createCard(world, controls, tooltip, member, slot);
      cards.push(card);
      row.append(card.view);
    }
  };
  const action = (text, key, press, mark) => {
    const button = iconButton('action glyph', text, press, mark);
    tooltip.explain(button, () => ({ text, key }));
    return button;
  };
  const waiting = iconButton('action glyph', 'Have the others wait or follow', controls.toggleWaiting, MARK.CALL_BACK);
  tooltip.explain(waiting, () => ({ text: controls.isAnyoneWaiting() ? 'Call everyone back' : 'Have the others wait here', key: 'F' }));
  const slow = action('Slow time', 'Space', () => controls.send({ type: COMMAND.TOGGLE_SLOW }), MARK.SLOW);
  const sneak = action('Sneak', 'C', () => controls.send({ type: COMMAND.TOGGLE_SNEAK }), MARK.SNEAK);
  const autoAttack = action('Attack foes within reach by oneself', 'R', controls.toggleAutoAttack, MARK.AUTO_ATTACK);
  const second = createSecond(controls);
  const bag = action('Inventory', 'I', () => turnTo(skills.view.hidden ? inventory : skills), MARK.BAG);
  const actions = element(
    'div', 'compartment actions',
    waiting,
    sneak,
    slow,
    autoAttack,
    ...(isTouchFirst() ? [second] : []),
    bag,
  );
  const panel = element(
    'div', 'spine',
    row,
    element('div', 'band'),
    element('div', 'compartment quickSlots', hotbar.view),
    element('div', 'band'),
    actions,
  );
  const sky = iconButton('glyph', 'Switch between day and night', () => controls.send({ type: COMMAND.TOGGLE_NIGHT }));
  tooltip.explain(sky, () => ({ text: world.night ? 'Bring the day' : 'Bring the night' }));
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
    update() {
      write(sky, world.night ? MARK.NIGHT : MARK.DAY);
      welcomeNewcomers();
      setHidden(waiting, world.party.length === 1);
      for (const card of cards) card.update();
      hotbar.update();
      write(second, hasShield(world.hero) ? MARK.GUARD : MARK.HEAVY);
      setShare(second, world.hero.guarding ? 1 : world.hero.strain ?? 0);
      setShare(slow, Math.max(0, world.slowLeft) / SLOW_SECONDS);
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
  const button = iconButton('action glyph', 'Hold to raise the shield or gather strength for a heavy blow', () => {});
  button.addEventListener('pointerdown', (event) => {
    button.setPointerCapture(event.pointerId);
    controls.holdSecond(true);
  });
  for (const end of ['pointerup', 'pointercancel']) button.addEventListener(end, () => controls.holdSecond(false));
  return button;
}

function createCard(world, controls, tooltip, member, slot) {
  const face = iconButton(
    'face', member.name, () => controls.send({ type: COMMAND.PLAY, slot }), picture(portraitOf(member.kind)),
  );
  const wounds = element('div', 'wounds');
  const life = element('div', 'life', element('div', 'blood'), wounds);
  const order = iconButton('order glyph', `Call ${member.name} back`, () => controls.send({ type: COMMAND.FOLLOW, slots: [slot] }), MARK.STAY);
  tooltip.explain(face, () => ({ text: member.wounds > 0 ? `${member.name} has wounds that only food, medicine or sleep will close` : member.name }));
  tooltip.explain(order, () => ({ text: `Call ${member.name} back` }));
  const view = element('div', 'card', face, life, order);
  return {
    view,
    update() {
      const fallen = member.health <= 0;
      setShare(life, fallen ? member.revival : member.health / member.maxHealth);
      setShare(wounds, fallen ? 0 : member.wounds / member.maxHealth);
      setHidden(order, member.order.type !== ORDER.STAY);
      view.classList.toggle('playing', member === world.hero);
      view.classList.toggle('fallen', fallen);
    },
  };
}
