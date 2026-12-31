import { cellsMarked, MARK, tileAt } from './plan.js';

export const STOREHOUSE = Object.freeze({
  left: 12,
  top: 40,
  rows: Object.freeze([
    '#############.####',
    '#.....#..........#',
    '#.....#..........#',
    '#.....D..........#',
    '......#..........#',
    '#.....#..........#',
    '#######..........#',
    '#................#',
    '#................#',
    '#................#',
    '#................#',
    '#................#',
    '##################',
  ]),
});

const CROPS = Object.freeze([
  ...[13.6, 14.9, 16.2, 17.5].flatMap((x) => [['herb', x, 48.4], ['herb', x, 49.6]]),
  ...[13.8, 15.2, 16.6].map((x) => ['mushroom', x, 50.9]),
]);

const FURNITURE = Object.freeze([
  ['chest', 13.9, 42.1, { owned: true, holds: { ring: 1, sword: 1, potion: 2 } }], ['crate', 15.4, 41.6, { owned: true, holds: { shield: 1 } }], ['crate', 16.8, 41.7, { owned: true }], ['barrel', 17.2, 45.2, { owned: true }],
  ['crate', 12.5, 44.8], ['lantern', 17.3, 42.9, { owned: true }],
  ['table', 21.6, 48.6, { owned: true }], ['cart', 20, 47.4, { opened: true }], ['crate', 23.1, 47.2, { owned: true, holds: { cloth: 2 } }], ['lantern', 22.7, 48.4, { owned: true }],
  ['medkit', 27.4, 45.6, { owned: true }], ['chair', 26.6, 47.9, { owned: true }], ['books', 28.4, 47.4, { words: ['blightSkull', 'to', 'youth', 'wait'] }],
  ['vase', 23.7, 38.8], ['vase', 24.3, 39.1], ['vase', 28.2, 42.4, { owned: true }], ['lantern', 27.2, 39.4, { owned: true }], ['sign', 24.6, 37.4, { words: [['stew', 'stew', 'to', 'shield'], ['warmCoat', 'to', 'sword']] }],
  ['fern', 11.2, 42.6], ['fern', 10.8, 45.8], ['fern', 19.6, 45.3], ['fern', 19.4, 41.6],
  ...CROPS.map(([kind, x, y]) => [kind, x, y, { owned: true }]),
]);

const WARDENS = Object.freeze([
  { kind: 'warden', route: [[15.9, 43.8]], facing: Math.PI * 1.22, watch: 4.5 },
  { kind: 'warden', route: [[20.4, 42.4], [26.8, 42.4], [26.4, 50.6], [19.4, 50.6]] },
  { kind: 'warden', route: [[26.6, 38.6]], facing: -Math.PI / 2 },
]);

export const STOREHOUSE_PLACE = Object.freeze({
  name: 'storehouse',
  plan: STOREHOUSE,
  props: [
    ...cellsMarked(STOREHOUSE, MARK.TILE).map((cell) => tileAt('wall', cell)),
    ...cellsMarked(STOREHOUSE, MARK.DOOR).map((cell) => tileAt('door', cell)),
    ...FURNITURE.map(([kind, x, y, contents]) => ({ kind, x, y, ...contents })),
  ],
  sentries: WARDENS,
  chambers: [],
});

export const STOREHOUSE_FOLK = Object.freeze([{ kind: 'trader', x: 21.4, y: 47.6 }, { kind: 'sister', x: 25.4, y: 46.6 }]);
