import { COMMAND } from '../shared/commands.js';
import { isFood, isGear, ITEMS, PLACE } from '../shared/items.js';
import { createCanvas } from './art/bake.js';
import { partsOf } from './draw/figures.js';
import { drawFigure } from './figure-picture.js';
import { createCell, element, setHidden } from './icons.js';
import { createStats, isWearable, noteOn } from './stats.js';

const COLUMNS = 8;
const FEWEST_ROWS = 6;
const FIGURE = Object.freeze({ width: 400, height: 520 });
const EMPTY_MARK = Object.freeze({
  [PLACE.HEAD]: '🪖', [PLACE.BODY]: '👕', [PLACE.HAND]: '🗡', [PLACE.CHARM]: '📿', [PLACE.OFFHAND]: '🛡', [PLACE.FEET]: '👢',
});

export function createInventory(player, controls, hotbar, drag, tooltip) {
  let hoveredCell = null;
  let items = [];

  const wear = (item) => {
    if (isWearable(player.hero, item)) controls.send({ type: COMMAND.EQUIP, slot: controls.heroSlot(), item });
  };
  const useItem = (item) => {
    if (isGear(item)) wear(item);
    else if (ITEMS[item].built) controls.toggleInHand(item);
    else if (isFood(item)) controls.send({ type: COMMAND.APPLY, item, slot: controls.heroSlot() });
  };
  const dropItem = (item, target) => {
    const index = hotbar.indexAt(target);
    if (index !== null) hotbar.assign(index, item);
    else if (isGear(item) && target?.closest('.doll')) wear(item);
  };

  const doll = createDoll(player, tooltip, (place) => {
    if (itemAt(player.hero, place)) controls.send({ type: COMMAND.UNEQUIP, slot: controls.heroSlot(), place });
  });
  const stats = createStats(tooltip);
  const rows = Math.max(FEWEST_ROWS, Math.ceil(Object.keys(ITEMS).length / COLUMNS));
  const cells = Array.from({ length: COLUMNS * rows }, (_, index) => {
    const cell = createCell('stored');
    cell.view.addEventListener('pointerdown', (event) => {
      if (event.button === 0 && items[index]) drag.start(event, items[index], { tap: useItem, drop: dropItem });
    });
    cell.view.addEventListener('pointerenter', () => { hoveredCell = index; });
    cell.view.addEventListener('pointerleave', () => { hoveredCell = null; });
    tooltip.explain(cell.view, () => (items[index] ? noteOn(player.hero, items[index]) : null));
    return cell;
  });
  const storedItemUnderPointer = () => (view.hidden || hoveredCell === null ? null : items[hoveredCell] ?? null);
  const view = element(
    'section', 'inventory',
    element('div', 'wearer', doll.view, stats.view),
    element('div', 'hinge'),
    element('div', 'stock', element('div', 'store', ...cells.map((cell) => cell.view))),
  );
  view.hidden = true;

  return {
    view,
    storedItemUnderPointer,
    update() {
      if (view.hidden) return;
      const { hero } = player;
      items = Object.keys(ITEMS).filter((item) => player.bag[item] > 0);
      cells.forEach((cell, index) => {
        const item = items[index] ?? null;
        cell.show(item, { amount: player.bag[item], dim: item !== null && isGear(item) && !isWearable(hero, item) });
      });
      doll.show(hero);
      stats.show(hero, drag.isDragging() ? null : storedItemUnderPointer() ?? hotbar.hoveredItem());
    },
  };
}

function createDoll(player, tooltip, takeOff) {
  const canvas = createCanvas(FIGURE.width, FIGURE.height);
  canvas.className = 'figure';
  const places = Object.entries(EMPTY_MARK).map(([place, mark]) => {
    const cell = createCell(`place ${place}`, mark);
    cell.view.addEventListener('click', () => takeOff(place));
    tooltip.explain(cell.view, () => {
      const item = itemAt(player.hero, place);
      return item ? noteOn(player.hero, item) : null;
    });
    return { place, cell };
  });
  let drawn = '';
  return {
    view: element('div', 'doll', canvas, ...places.map(({ cell }) => cell.view)),
    show(member) {
      for (const { place, cell } of places) {
        const hasPlace = member.places.includes(place);
        setHidden(cell.view, !hasPlace);
        if (hasPlace) cell.show(itemAt(member, place));
      }
      const parts = partsOf(member);
      const look = JSON.stringify(parts);
      if (look === drawn) return;
      drawn = look;
      drawFigure(canvas, parts);
    },
  };
}

function itemAt({ weapon, gear }, place) {
  if (place === PLACE.HAND) return ITEMS[weapon] ? weapon : null;
  return gear[place] ?? null;
}
