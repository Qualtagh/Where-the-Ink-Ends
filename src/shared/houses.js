import { tileAt } from './plan.js';

export const HOUSE = Object.freeze({ left: 13, top: 19, right: 23, bottom: 26, doorX: 18 });
export const REFUGE_HOUSES = Object.freeze({
  steward: Object.freeze({ left: 30, top: 138, right: 39, bottom: 145, doorX: 34 }),
  long: Object.freeze({ left: 42, top: 136, right: 54, bottom: 142, doorX: 48 }),
});
export const COTTAGE = Object.freeze({ left: 7, top: 173, right: 13, bottom: 178, doorX: 10, isWindowless: true });
const HOUSES = Object.freeze([HOUSE, ...Object.values(REFUGE_HOUSES), COTTAGE]);

export function outlineOf({ left, top, right, bottom }) {
  const tiles = [];
  for (let row = top; row <= bottom; row += 1) {
    for (let column = left; column <= right; column += 1) {
      const isEdge = column === left || column === right || row === top || row === bottom;
      if (isEdge) tiles.push({ column, row });
    }
  }
  return tiles;
}

export function wallsOf(house) {
  const isDoorway = ({ column, row }) => column === house.doorX && row === house.bottom;
  return outlineOf(house).filter((tile) => !isDoorway(tile)).map((tile) => tileAt('wall', tile));
}

export function insideHouse(x, y) {
  return HOUSES.some(({ left, top, right, bottom }) => x >= left && x < right + 1 && y >= top && y < bottom + 1);
}

export function hasWindow(column, row) {
  return HOUSES.some(({ left, right, bottom, doorX, isWindowless }) => !isWindowless && row === bottom && [doorX - 2, doorX + 2, left + 2, right - 2].includes(column));
}
