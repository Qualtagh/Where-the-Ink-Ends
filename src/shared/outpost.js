import { CANDLE_HINT } from './cave.js';
import { cellsMarked, MARK, tileAt } from './plan.js';

export const OUTPOST = Object.freeze({
  left: 62,
  top: 38,
  rows: Object.freeze([
    '####D############',
    '#..#....#.......#',
    '#..#....#.......#',
    '##D#....#.......#',
    '#...............#',
    '#...............#',
    '#.......#.......#',
    '####.####.......#',
    '#.......#.......#',
    '#................',
    '#...............#',
    '#.......#.......#',
    '####.############',
  ]),
});

const FURNITURE = Object.freeze([
  ['chest', 76.4, 40.1, { holds: { amulet: 1, bomb: 3, potion: 2 } }],
  ['sign', 74.4, 40.4, { words: [...CANDLE_HINT, 'to', 'mountain', 'door'] }], ['table', 73.2, 40], ['chair', 72.1, 40.4], ['crate', 71.6, 43.6], ['crate', 77.2, 45.4], ['barrel', 74.4, 46.2], ['barrel', 75.4, 46.5],
  ['lantern', 77.3, 41.6], ['table', 68.4, 44.4], ['chair', 69.5, 44.3], ['chest', 69.2, 39.9, { holds: { sword: 1, helmet: 1 } }], ['rock', 66.9, 43.8], ['vase', 63.6, 44.4], ['lantern', 63.6, 46.4],
  ['bed', 64.4, 49.4], ['chest', 64.8, 46.6, { holds: { portrait: 1 } }], ['crate', 67.6, 47.4], ['barrel', 69.2, 49.4], ['lantern', 67.6, 37.4], ['rock', 72.6, 49.2],
  ['sign', 64.6, 32.8, { words: [['↑', 'mountain'], ['→', 'nest'], ['↓', 'blightSkull']] }],
  ['fern', 61, 38.6], ['fern', 64.8, 36.9], ['fern', 60.8, 43.2], ['fern', 60.8, 47.6], ['fern', 64.6, 52], ['fern', 66.8, 52.7], ['fern', 69.4, 51.8],
  ['fern', 73.5, 52.2], ['fern', 80.6, 45.7], ['fern', 80.4, 49.6], ['fern', 81.4, 41.5], ['fern', 74.2, 36.9], ['fern', 68.9, 45.7],
  ['fern', 71.4, 47.4], ['fern', 71.2, 41.4], ['rock', 70.4, 35.2], ['rock', 81.8, 38.2],
]);

const SENTRIES = Object.freeze([
  { kind: 'hollow', route: [[59.8, 41], [59.8, 52.6], [80.2, 52.6], [59.8, 52.6]] },
  { kind: 'hollow', route: [[67.6, 40.4], [67.6, 42.4], [63.6, 42.9], [67.6, 42.4]] },
  { kind: 'hollow', route: [[72.8, 42], [76.4, 43.2], [76.4, 48.4], [72.8, 47.8]] },
  { kind: 'hollow', route: [[75.2, 41.4]], facing: Math.PI * 0.7 },
  { kind: 'brother', route: [[64.4, 47.4], [71, 48]] },
]);

function outpostProps() {
  return [
    ...cellsMarked(OUTPOST, MARK.TILE).map((cell) => tileAt('wall', cell, { ruined: true })),
    ...cellsMarked(OUTPOST, MARK.DOOR).map((cell) => tileAt('door', cell, { shut: true })),
    ...FURNITURE.map(([kind, x, y, contents]) => ({ kind, x, y, ...contents })),
  ];
}

export const OUTPOST_PLACE = Object.freeze({ name: 'outpost', plan: OUTPOST, props: outpostProps(), sentries: SENTRIES, strangers: [{ kind: 'guard', x: 64, y: 40.2, weapon: 'fists', gear: { body: 'vest', feet: 'boot' } }], chambers: [] });
