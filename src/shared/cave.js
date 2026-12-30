import { cellsMarked, MARK, tileAt } from './plan.js';

export const CAVE = Object.freeze({
  left: 62,
  top: 3,
  rows: Object.freeze([
    '  ##################  ',
    ' ########22222222#### ',
    '###33333#222222222####',
    '###33333#2222222222###',
    '###33333##222222222###',
    '###33333###2222222####',
    '#####S######2222######',
    '###11111111#222#######',
    '###111111111222#######',
    '###11111111111########',
    '####1111111111########',
    '####111111111######## ',
    '######...############ ',
    ' #####...########### ',
  ]),
});

const LOCK = 'cave';
const CANDLES_WANTED = Object.freeze([true, false, true, true]);
const SECRET = 'S';

const FURNITURE = Object.freeze([
  ['sign', 71.8, 17.6, { words: ['to', 'candle', 'door'] }], ['lantern', 67.4, 17.3],
  ['rock', 67.2, 13.8], ['mushroom', 74.4, 12.6], ['mushroom', 65.6, 12.2], ['grave', 73.2, 13.7, { words: ['candle', 'to', 'brick', 'to', 'chest'] }],
  ['mushroom', 79.4, 6.8], ['mushroom', 72, 5.4], ['crate', 77.6, 4.9], ['rock', 73.5, 7.4], ['vase', 71.6, 6.6], ['lantern', 79.2, 5.6],
  ['chest', 75.4, 4.8, { holds: { potion: 1, bomb: 2 } }],
  ['chest', 67.5, 6, { holds: { amulet: 1, potion: 3, bomb: 3 } }], ['books', 65.7, 5.7, { words: ['woman', 'to', 'chest', 'wait'] }],
  ['lantern', 69.4, 5.8], ['vase', 65.6, 7.6], ['vase', 69.4, 7.7],
]);

const DWELLERS = Object.freeze({
  2: [
    { kind: 'spider', route: [[75.4, 6.4]], facing: Math.PI / 2, watch: 4 },
    { kind: 'spider', route: [[78.4, 7.4]], facing: Math.PI, watch: 4 },
    { kind: 'spider', route: [[72.8, 5.2]], facing: 0, watch: 4 },
    { kind: 'scorpion', route: [[76.6, 5.6]], facing: Math.PI / 2, watch: 4 },
  ],
});

// What the outpost knows about the candles of the cave.
export const CANDLE_HINT = Object.freeze(CANDLES_WANTED.map((lit) => (lit ? 'candle' : 'snuffedCandle')));

const CHAMBERS = Object.freeze(['1', '2', '3'].map((mark) => ({ cells: cellsMarked(CAVE, mark), dwellers: DWELLERS[mark] ?? [] })));

function caveProps() {
  return [
    ...cellsMarked(CAVE, MARK.TILE).map((cell) => tileAt('cliff', cell)),
    ...cellsMarked(CAVE, SECRET).map((cell) => tileAt('secretDoor', cell, { lock: LOCK })),
    ...CANDLES_WANTED.map((wanted, i) => ({ kind: 'candle', x: 68.8 + i * 1.1, y: 10.6, lit: false, lock: LOCK, wanted })),
    ...FURNITURE.map(([kind, x, y, contents]) => ({ kind, x, y, ...contents })),
  ];
}

export const CAVE_PLACE = Object.freeze({ name: 'cave', plan: CAVE, props: caveProps(), sentries: [], strangers: [{ kind: 'scribe', x: 66.8, y: 7 }], chambers: CHAMBERS });
