import { COMMAND } from '../shared/commands.js';
import { isGear, isWeapon, ITEMS, QUICK_SLOTS } from '../shared/items.js';
import { createCell, element } from './icons.js';
import { isWearable, isWorn, noteOn } from './stats.js';
import { keycap } from './tooltip.js';

export function createHotbar(world, controls, tooltip) {
  const use = (index) => {
    const item = world.quick[index];
    if (!item) return;
    if (isWorn(world.hero, item) && !isWeapon(item)) controls.send({ type: COMMAND.UNEQUIP, slot: controls.heroSlot(), place: ITEMS[item].place });
    else if (isGear(item)) controls.send({ type: COMMAND.EQUIP, slot: controls.heroSlot(), item });
    else if (ITEMS[item].built) controls.toggleInHand(item);
    else controls.send({ type: COMMAND.APPLY, item });
  };
  const assign = (index, item) => controls.send({ type: COMMAND.ASSIGN, index, item });
  let hovered = null;
  const cells = Array.from({ length: QUICK_SLOTS }, (_, index) => {
    const cell = createCell('quick');
    cell.view.dataset.quick = index;
    cell.view.append(keycap(numeral(index)));
    cell.view.addEventListener('click', ({ pointerType }) => {
      const item = world.quick[index];
      if (pointerType === 'touch' && item && ITEMS[item].thrown) controls.toggleInHand(item);
      else use(index);
    });
    cell.view.addEventListener('contextmenu', ({ pointerType }) => {
      if (pointerType !== 'touch') assign(index, null);
    });
    cell.view.addEventListener('pointerenter', () => { hovered = index; });
    cell.view.addEventListener('pointerleave', () => { hovered = null; });
    tooltip.explain(cell.view, () => (world.quick[index] ? noteOn(world.hero, world.quick[index], numeral(index)) : null));
    return cell;
  });

  return {
    view: element('div', 'hotbar', ...cells.map(({ view }) => view)),
    hoveredItem: () => (hovered === null ? null : world.quick[hovered]),
    use,
    assign,
    keyOf: (index) => `Digit${numeral(index)}`,
    indexAt(target) {
      const slot = target?.closest('[data-quick]');
      return slot ? Number(slot.dataset.quick) : null;
    },
    update() {
      cells.forEach((cell, index) => {
        const item = world.quick[index];
        const amount = world.bag[item] ?? 0;
        const worn = item !== null && isWorn(world.hero, item);
        cell.view.classList.toggle('ready', item !== null && item === controls.itemInHand());
        cell.show(item, { amount, worn, dim: !worn && (amount === 0 || (isGear(item) && !isWearable(world.hero, item))) });
      });
    },
  };
}

function numeral(index) {
  return String((index + 1) % QUICK_SLOTS);
}
