export const FARM = Object.freeze({ left: 12, top: 11, rows: Object.freeze(Array.from({ length: 6 }, () => '............')) });
export const COW_SPOT = Object.freeze({ x: 21.6, y: 14.4 });

const ROWS = Object.freeze([12, 13.1, 14.2, 15.3, 16.4]);
const LONGEST_ROW = 8;
const GAP = 0.8;

export const FARM_PLACE = Object.freeze({
  name: 'farm', plan: FARM, sentries: [], chambers: [],
  props: ROWS.flatMap((y) => Array.from({ length: LONGEST_ROW }, (_, i) => ({ kind: 'wheat', x: 12.8 + i * GAP, y }))),
});
