import { COMMAND } from '../shared/commands.js';
import { isGear, QUICK_SLOTS } from '../shared/items.js';
import { createCell, element } from './icons.js';

export function createHotbar(world, controls) {
  const use = (index) => {
    const item = world.quick[index];
    if (!item) return;
    if (isGear(item)) controls.send({ type: COMMAND.EQUIP, slot: controls.heroSlot(), item });
    else controls.send({ type: COMMAND.APPLY, item });
  };
  const assign = (index, item) => controls.send({ type: COMMAND.ASSIGN, index, item });
  const cells = Array.from({ length: QUICK_SLOTS }, (_, index) => {
    const cell = createCell('quick');
    cell.view.dataset.quick = index;
    cell.view.append(element('span', 'numeral', numeral(index)));
    cell.view.addEventListener('click', () => use(index));
    cell.view.addEventListener('contextmenu', () => assign(index, null));
    return cell;
  });

  return {
    view: element('div', 'hotbar', ...cells.map(({ view }) => view)),
    use,
    assign,
    keyOf: (index) => `Digit${numeral(index)}`,
    indexAt(target) {
      const slot = target?.closest('[data-quick]');
      return slot ? Number(slot.dataset.quick) : null;
    },
    update() {
      const { weapon, gear } = world.hero;
      cells.forEach((cell, index) => {
        const item = world.quick[index];
        const amount = world.bag[item] ?? 0;
        const worn = item !== null && (weapon === item || Object.values(gear).includes(item));
        cell.show(item, { amount, worn, dim: amount === 0 && !worn });
      });
    },
  };
}

function numeral(index) {
  return String((index + 1) % QUICK_SLOTS);
}
