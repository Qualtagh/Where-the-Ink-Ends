import { COMMAND, ORDER } from '../shared/commands.js';
import { SLOW_SECONDS } from '../shared/simulation.js';
import { createDrag } from './drag.js';
import { portraitOf } from './draw/figures.js';
import { dressPage } from './frame.js';
import { createHotbar } from './hotbar.js';
import { element, iconButton, MARK, picture, setHidden, setShare, write } from './icons.js';
import { createInventory } from './inventory.js';
import { createTooltip } from './tooltip.js';

const ORDER_MARK = Object.freeze({
  [ORDER.FOLLOW]: '', [ORDER.GO]: MARK.GO, [ORDER.STAY]: MARK.STAY, [ORDER.STRIKE]: MARK.ATTACK, [ORDER.FETCH]: MARK.FETCH,
});

export function createPanel(world, controls) {
  dressPage();
  const tooltip = createTooltip();
  const drag = createDrag();
  const hotbar = createHotbar(world, controls, tooltip);
  const inventory = createInventory(world, controls, hotbar, drag, tooltip);
  const cards = world.party.map((member, slot) => createCard(world, controls, tooltip, member, slot));
  const action = (text, key, press, mark) => {
    const button = iconButton('action glyph', text, press, mark);
    tooltip.explain(button, () => ({ text, key }));
    return button;
  };
  const slow = action('Slow time', 'Space', () => controls.send({ type: COMMAND.TOGGLE_SLOW }), MARK.SLOW);
  const sneak = action('Sneak', 'C', () => controls.send({ type: COMMAND.TOGGLE_SNEAK }), MARK.SNEAK);
  const actions = element(
    'div', 'compartment actions',
    action('Call everyone back', 'F', controls.callEveryoneBack, MARK.CALL_BACK),
    sneak,
    slow,
    action('Inventory', 'I', inventory.toggle, MARK.BAG),
  );
  const panel = element(
    'div', 'spine',
    element('div', 'compartment cards', ...cards.map(({ view }) => view)),
    element('div', 'band'),
    element('div', 'compartment quickSlots', hotbar.view),
    element('div', 'band'),
    actions,
    controls.touchButtons,
  );
  const sky = iconButton('sky glyph', 'Switch between day and night', () => controls.send({ type: COMMAND.TOGGLE_NIGHT }));
  tooltip.explain(sky, () => ({ text: world.night ? 'Bring the day' : 'Bring the night' }));
  const fullScreen = iconButton('fullScreen glyph', 'Full screen', toggleFullScreen, MARK.FULL_SCREEN);
  setHidden(fullScreen, !document.fullscreenEnabled);
  const corner = element('div', 'corner', fullScreen, sky);
  const hud = element('div', 'hud', inventory.view, panel);
  document.body.append(corner, hud);
  for (const surface of [hud, corner]) surface.addEventListener('mousedown', (event) => event.preventDefault());

  controls.bind('KeyI', inventory.toggle);
  controls.bind('Escape', inventory.close);
  world.quick.forEach((_, index) => controls.bind(hotbar.keyOf(index), () => {
    const item = inventory.storedItemUnderPointer();
    if (item) hotbar.assign(index, item);
    else hotbar.use(index);
  }));

  return {
    update() {
      write(sky, world.night ? MARK.NIGHT : MARK.DAY);
      for (const card of cards) card.update();
      hotbar.update();
      setShare(slow, Math.max(0, world.slowLeft) / SLOW_SECONDS);
      setShare(sneak, world.sneaking ? 1 : 0);
      inventory.update();
      tooltip.update(drag.isDragging());
    },
  };
}

function toggleFullScreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen({ navigationUI: 'hide' });
}

function createCard(world, controls, tooltip, member, slot) {
  const face = iconButton(
    'face', member.name, () => controls.send({ type: COMMAND.PLAY, slot }), picture(portraitOf(member.kind)),
  );
  const life = element('div', 'life', element('div', 'blood'));
  const order = iconButton('order glyph', `Call ${member.name} back`, () => controls.send({ type: COMMAND.FOLLOW, slots: [slot] }));
  tooltip.explain(face, () => ({ text: member.name }));
  tooltip.explain(order, () => ({ text: `Call ${member.name} back` }));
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
