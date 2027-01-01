import { COMMAND } from '../shared/commands.js';
import { isGear, isWeapon, ITEMS, QUICK_SLOTS } from '../shared/items.js';
import { createCell, element } from './icons.js';
import { isWearable, isWorn, noteOn } from './stats.js';
import { keycap } from './tooltip.js';

export function createHotbar(player, controls, tooltip) {
  const use = (index) => {
    const item = player.quick[index];
    if (!item) return;
    if (isWorn(player.hero, item) && !isWeapon(item)) controls.send({ type: COMMAND.UNEQUIP, slot: controls.heroSlot(), place: ITEMS[item].place });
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
      const item = player.quick[index];
      if (pointerType === 'touch' && item && ITEMS[item].thrown) controls.toggleInHand(item);
      else use(index);
    });
    cell.view.addEventListener('contextmenu', ({ pointerType }) => {
      if (pointerType !== 'touch') assign(index, null);
    });
    cell.view.addEventListener('pointerenter', () => { hovered = index; });
    cell.view.addEventListener('pointerleave', () => { hovered = null; });
    tooltip.explain(cell.view, () => (player.quick[index] ? noteOn(player.hero, player.quick[index], numeral(index)) : null));
    return cell;
  });

  return {
    view: element('div', 'hotbar', ...cells.map(({ view }) => view)),
    hoveredItem: () => (hovered === null ? null : player.quick[hovered]),
    use,
    assign,
    keyOf: (index) => `Digit${numeral(index)}`,
    indexAt(target) {
      const slot = target?.closest('[data-quick]');
      return slot ? Number(slot.dataset.quick) : null;
    },
    update() {
      cells.forEach((cell, index) => {
        const item = player.quick[index];
        const amount = player.bag[item] ?? 0;
        const worn = item !== null && isWorn(player.hero, item);
        cell.view.classList.toggle('ready', item !== null && item === controls.itemInHand());
        cell.show(item, { amount, worn, dim: !worn && (amount === 0 || (isGear(item) && !isWearable(player.hero, item))) });
      });
    },
  };
}

function numeral(index) {
  return String((index + 1) % QUICK_SLOTS);
}
