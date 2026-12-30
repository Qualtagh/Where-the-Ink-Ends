import { COMMAND } from '../shared/commands.js';
import { isFood, isGear, ITEMS, PLACE } from '../shared/items.js';
import { context, createCanvas } from './art/bake.js';
import { partsOf } from './draw/figures.js';
import { createCell, element, imageOf, setHidden } from './icons.js';
import { createStats, isWearable, noteOn } from './stats.js';

const COLUMNS = 8;
const FEWEST_ROWS = 6;
const FIGURE = Object.freeze({ width: 400, height: 520, margin: 20 });
const EMPTY_MARK = Object.freeze({
  [PLACE.HEAD]: '🪖', [PLACE.BODY]: '👕', [PLACE.HAND]: '🗡', [PLACE.CHARM]: '📿', [PLACE.OFFHAND]: '🛡', [PLACE.FEET]: '👢',
});

export function createInventory(world, controls, hotbar, drag, tooltip) {
  let hoveredCell = null;
  let items = [];

  const wear = (item) => {
    if (isWearable(world.hero, item)) controls.send({ type: COMMAND.EQUIP, slot: controls.heroSlot(), item });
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

  const doll = createDoll(world, tooltip, (place) => {
    if (place !== PLACE.HAND && world.hero.gear[place]) controls.send({ type: COMMAND.UNEQUIP, slot: controls.heroSlot(), place });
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
    tooltip.explain(cell.view, () => (items[index] ? noteOn(world.hero, items[index]) : null));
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
    toggle() {
      view.hidden = !view.hidden;
    },
    close() {
      view.hidden = true;
    },
    storedItemUnderPointer,
    update() {
      if (view.hidden) return;
      const { hero } = world;
      items = Object.keys(ITEMS).filter((item) => world.bag[item] > 0);
      cells.forEach((cell, index) => {
        const item = items[index] ?? null;
        cell.show(item, { amount: world.bag[item], dim: item !== null && isGear(item) && !isWearable(hero, item) });
      });
      doll.show(hero);
      stats.show(hero, drag.isDragging() ? null : storedItemUnderPointer() ?? hotbar.hoveredItem());
    },
  };
}

function createDoll(world, tooltip, takeOff) {
  const canvas = createCanvas(FIGURE.width, FIGURE.height);
  canvas.className = 'figure';
  const places = Object.entries(EMPTY_MARK).map(([place, mark]) => {
    const cell = createCell(`place ${place}`, mark);
    cell.view.addEventListener('click', () => takeOff(place));
    tooltip.explain(cell.view, () => {
      const item = itemAt(world.hero, place);
      return item ? noteOn(world.hero, item) : null;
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

function drawFigure(canvas, parts) {
  const pieces = parts.map((part) => {
    const image = imageOf(part.name);
    return { ...part, image, width: (image.width / image.height) * part.height };
  });
  const left = Math.min(...pieces.map(({ x, width }) => x - width / 2));
  const right = Math.max(...pieces.map(({ x, width }) => x + width / 2));
  const top = Math.min(...pieces.map(({ y, height }) => y - height));
  const bottom = Math.max(...pieces.map(({ y }) => y));
  const room = { width: canvas.width - FIGURE.margin * 2, height: canvas.height - FIGURE.margin * 2 };
  const scale = Math.min(room.width / (right - left), room.height / (bottom - top));
  const ctx = context(canvas);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(scale, scale);
  ctx.translate(-(left + right) / 2, -(top + bottom) / 2);
  for (const { image, x, y, width, height, mirrored } of pieces) {
    ctx.save();
    ctx.translate(x, y);
    if (mirrored) ctx.scale(-1, 1);
    ctx.drawImage(image, -width / 2, -height, width, height);
    ctx.restore();
  }
  ctx.restore();
}

function itemAt({ weapon, gear }, place) {
  if (place === PLACE.HAND) return ITEMS[weapon] ? weapon : null;
  return gear[place] ?? null;
}
