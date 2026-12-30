import { COMMAND, ORDER } from '../shared/commands.js';
import { SLOW_SECONDS } from '../shared/simulation.js';
import { createDrag } from './drag.js';
import { portraitOf } from './draw/figures.js';
import { dressPage } from './frame.js';
import { createHotbar } from './hotbar.js';
import { element, iconButton, MARK, picture, setHidden, setShare, write } from './icons.js';
import { createInventory } from './inventory.js';

const ORDER_MARK = Object.freeze({
  [ORDER.FOLLOW]: '', [ORDER.GO]: MARK.GO, [ORDER.STAY]: MARK.STAY, [ORDER.STRIKE]: MARK.STRIKE, [ORDER.FETCH]: MARK.FETCH,
});

export function createPanel(world, stage, controls) {
  dressPage();
  const hotbar = createHotbar(world, controls);
  const inventory = createInventory(world, controls, hotbar, createDrag());
  const cards = world.party.map((member, slot) => createCard(world, controls, member, slot));
  const slow = iconButton('action glyph', 'Slow time (Space)', () => controls.send({ type: COMMAND.TOGGLE_SLOW }), MARK.SLOW);
  const actions = element(
    'div', 'actions',
    iconButton('action glyph', 'Call everyone back (F)', controls.callEveryoneBack, MARK.CALL_BACK),
    slow,
    iconButton('action glyph', 'Open the inventory (I)', inventory.toggle, MARK.BAG),
  );
  const panel = element('div', 'sheet panel', element('div', 'cards', ...cards.map(({ view }) => view)), hotbar.view, actions);
  const sky = iconButton('sky glyph', 'Switch between day and night', () => { stage.night = !stage.night; });
  const hud = element('div', 'hud', inventory.view, panel);
  document.body.append(hud, sky);
  for (const surface of [hud, sky]) surface.addEventListener('mousedown', (event) => event.preventDefault());

  controls.bind('KeyI', inventory.toggle);
  controls.bind('Escape', inventory.close);
  world.quick.forEach((_, index) => controls.bind(hotbar.keyOf(index), () => {
    const item = inventory.hoveredItem();
    if (item) hotbar.assign(index, item);
    else hotbar.use(index);
  }));

  return {
    update() {
      write(sky, stage.night ? MARK.NIGHT : MARK.DAY);
      for (const card of cards) card.update();
      hotbar.update();
      setShare(slow, Math.max(0, world.slowLeft) / SLOW_SECONDS);
      inventory.update();
    },
  };
}

function createCard(world, controls, member, slot) {
  const face = iconButton(
    'face', 'Play this one (Tab for the next)', () => controls.send({ type: COMMAND.PLAY, slot }), picture(portraitOf(member.kind)),
  );
  const life = element('div', 'life', element('div', 'blood'));
  const order = iconButton('order glyph', 'Call back', () => controls.send({ type: COMMAND.FOLLOW, slots: [slot] }));
  const view = element('div', 'card', face, life, order);
  return {
    view,
    update() {
      const fallen = member.health <= 0;
      setShare(life, fallen ? member.revival : member.health / member.maxHealth);
      write(order, ORDER_MARK[member.order.type]);
      setHidden(order, member === world.hero || member.order.type === ORDER.FOLLOW);
      view.classList.toggle('playing', member === world.hero);
      view.classList.toggle('fallen', fallen);
    },
  };
}
