import { COMMAND } from '../shared/commands.js';
import { isFood, isWeapon, ITEMS } from '../shared/items.js';
import { element, iconButton, picture, setHidden, write } from './icons.js';

const TILE_ICON = 44;

export function createBag(world, controls) {
  return createShelf('bag', world.bag, Object.keys(ITEMS), (item) => {
    if (isFood(item)) return () => controls.send({ type: COMMAND.EAT, item });
    if (isWeapon(item)) return () => controls.send({ type: COMMAND.EQUIP, slot: chosenFighter(world), item });
    return null;
  });
}

export function createShelf(className, bag, items, actionOf) {
  const tiles = items.map((item) => {
    const count = element('span', 'count');
    const icon = picture(item, TILE_ICON);
    const action = actionOf(item);
    const tile = action
      ? iconButton('tile', ITEMS[item].label, action, icon, count)
      : element('div', 'tile', icon, count);
    tile.title = ITEMS[item].label;
    tile.hidden = true;
    return { item, tile, count };
  });
  const view = element('div', className, ...tiles.map(({ tile }) => tile));
  view.hidden = true;

  return {
    view,
    toggle() {
      view.hidden = !view.hidden;
    },
    close() {
      view.hidden = true;
    },
    update() {
      if (view.hidden) return;
      for (const { item, tile, count } of tiles) {
        const amount = bag[item] ?? 0;
        setHidden(tile, amount === 0);
        write(count, amount > 1 ? String(amount) : '');
      }
    },
  };
}

function chosenFighter(world) {
  const chosen = world.party.filter((member) => member !== world.hero && member.selected);
  return chosen.length === 1 && chosen[0].armed ? world.party.indexOf(chosen[0]) : 0;
}
