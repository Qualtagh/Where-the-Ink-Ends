import { COMMAND } from '../shared/commands.js';
import { isFood, isGear, ITEMS, PLACE } from '../shared/items.js';
import { context, createCanvas } from './art/bake.js';
import { partsOf, portraitOf } from './draw/figures.js';
import { createCell, element, iconButton, imageOf, MARK, picture, setHidden, write } from './icons.js';

const COLUMNS = 8;
const FEWEST_ROWS = 6;
const FIGURE = Object.freeze({ width: 400, height: 520, margin: 20 });
const EMPTY_MARK = Object.freeze({
  [PLACE.HEAD]: '🪖', [PLACE.BODY]: '👕', [PLACE.HAND]: '🗡', [PLACE.CHARM]: '📿', [PLACE.OFFHAND]: '🛡', [PLACE.FEET]: '👢',
});
const STATS = Object.freeze([
  { name: 'armour', mark: MARK.ARMOUR, title: 'Less harm taken' },
  { name: 'might', mark: MARK.MIGHT, title: 'Stronger attacks' },
  { name: 'haste', mark: MARK.HASTE, title: 'Faster walking' },
]);

export function createInventory(world, controls, hotbar, drag) {
  let slot = controls.heroSlot();
  let hoveredCell = null;
  let items = [];
  const shownMember = () => world.party[slot];

  const wear = (item) => {
    if (canWear(shownMember(), item)) controls.send({ type: COMMAND.EQUIP, slot, item });
  };
  const useItem = (item) => {
    if (isGear(item)) wear(item);
    else if (isFood(item)) controls.send({ type: COMMAND.APPLY, item, slot });
  };
  const dropItem = (item, target) => {
    const index = hotbar.indexAt(target);
    if (index !== null) hotbar.assign(index, item);
    else if (isGear(item) && target?.closest('.doll')) wear(item);
  };

  const tabs = world.party.map((member, index) => iconButton(
    'tab', 'Show this one\'s equipment', () => { slot = index; }, picture(portraitOf(member.kind)),
  ));
  const doll = createDoll((place) => {
    if (place !== PLACE.HAND && shownMember().gear[place]) controls.send({ type: COMMAND.UNEQUIP, slot, place });
  });
  const stats = STATS.map(({ name, mark, title }) => {
    const value = element('span', 'value');
    const view = element('span', 'stat', element('span', 'glyph', mark), value);
    view.title = title;
    return { name, value, view };
  });
  const rows = Math.max(FEWEST_ROWS, Math.ceil(Object.keys(ITEMS).length / COLUMNS));
  const cells = Array.from({ length: COLUMNS * rows }, (_, index) => {
    const cell = createCell('stored');
    cell.view.addEventListener('pointerdown', (event) => {
      if (event.button === 0 && items[index]) drag.start(event, items[index], { tap: useItem, drop: dropItem });
    });
    cell.view.addEventListener('pointerenter', () => { hoveredCell = index; });
    cell.view.addEventListener('pointerleave', () => { hoveredCell = null; });
    return cell;
  });
  const view = element(
    'section', 'sheet inventory',
    element('div', 'wearer',
      element('div', 'tabs', ...tabs),
      doll.view,
      element('div', 'stats', ...stats.map((stat) => stat.view))),
    element('div', 'store', ...cells.map((cell) => cell.view)),
  );
  view.hidden = true;

  return {
    view,
    toggle() {
      slot = controls.heroSlot();
      view.hidden = !view.hidden;
    },
    close() {
      view.hidden = true;
    },
    hoveredItem: () => (view.hidden || hoveredCell === null ? null : items[hoveredCell] ?? null),
    update() {
      if (view.hidden) return;
      const member = shownMember();
      items = Object.keys(ITEMS).filter((item) => world.bag[item] > 0);
      cells.forEach((cell, index) => {
        const item = items[index] ?? null;
        cell.show(item, { amount: world.bag[item], dim: item !== null && isGear(item) && !canWear(member, item) });
      });
      tabs.forEach((tab, index) => {
        tab.classList.toggle('playing', index === slot);
        tab.classList.toggle('fallen', world.party[index].health <= 0);
      });
      doll.show(member);
      for (const { name, value } of stats) write(value, `${Math.round(member[name] * 100)}%`);
    },
  };
}

function createDoll(takeOff) {
  const canvas = createCanvas(FIGURE.width, FIGURE.height);
  canvas.className = 'figure';
  const places = Object.entries(EMPTY_MARK).map(([place, mark]) => {
    const cell = createCell(`place ${place}`, mark);
    cell.view.addEventListener('click', () => takeOff(place));
    return { place, cell };
  });
  let drawn = '';
  return {
    view: element('div', 'doll', canvas, ...places.map(({ cell }) => cell.view)),
    show(member) {
      for (const { place, cell } of places) {
        const hasPlace = member.places.includes(place);
        setHidden(cell.view, !hasPlace);
        if (hasPlace) cell.show((place === PLACE.HAND ? member.weapon : member.gear[place]) ?? null);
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

function canWear(member, item) {
  return member.places.includes(ITEMS[item].place);
}
