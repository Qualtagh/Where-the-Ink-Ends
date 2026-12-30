import { tileAt } from './plan.js';

export const HOUSE = Object.freeze({ left: 13, top: 19, right: 23, bottom: 26, doorX: 18 });
export const REFUGE_HOUSES = Object.freeze({
  own: Object.freeze({ left: 30, top: 138, right: 39, bottom: 145, doorX: 34 }),
  elder: Object.freeze({ left: 44, top: 136, right: 52, bottom: 142, doorX: 48 }),
  store: Object.freeze({ left: 58, top: 136, right: 67, bottom: 142, doorX: 62 }),
});
const HOUSES = Object.freeze([HOUSE, ...Object.values(REFUGE_HOUSES)]);

export function wallsOf({ left, top, right, bottom, doorX }) {
  const walls = [];
  for (let row = top; row <= bottom; row += 1) {
    for (let column = left; column <= right; column += 1) {
      const isEdge = column === left || column === right || row === top || row === bottom;
      if (isEdge && !(column === doorX && row === bottom)) walls.push(tileAt('wall', { column, row }));
    }
  }
  return walls;
}

export function insideHouse(x, y) {
  return HOUSES.some(({ left, top, right, bottom }) => x >= left && x < right + 1 && y >= top && y < bottom + 1);
}

export function hasWindow(column, row) {
  return HOUSES.some(({ left, right, bottom, doorX }) => row === bottom && [doorX - 2, doorX + 2, left + 2, right - 2].includes(column));
}
