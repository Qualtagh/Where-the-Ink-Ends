import { REFUGE_HOUSES, wallsOf } from './houses.js';
import { MARK } from './plan.js';

// Where everyone who fled is fed and housed: a long house and rows of tents around a fire that never goes out.
export const CAMP_FIRE = Object.freeze({ x: 48, y: 151, light: 9 });
export const CAMP_GROUNDS = Object.freeze([
  { x: 49, y: 146, radius: 12 }, { x: 63, y: 145, radius: 12 }, { x: 47, y: 157, radius: 7 }, { x: 67, y: 157, radius: 7 },
]);
const AREA = Object.freeze({ left: 40, top: 133, right: 76, bottom: 165 });

export const CAMP_SPOTS = Object.freeze({
  infirmary: Object.freeze({ x: 67, y: 160 }),
  folk: Object.freeze({
    elder: { x: 42.4, y: 150 }, cow: { x: 41, y: 153.8 }, trader: { x: 60.4, y: 147.6 }, sister: { x: 52.6, y: 147.6 },
    mage: { x: 60.4, y: 153.2 }, knight: { x: 63.6, y: 157.2 }, gatekeeper: { x: 86, y: 153 },
    cook: { x: 45.2, y: 147.2 }, steward: { x: 51.4, y: 150.6 }, mother: { x: 47.6, y: 157.6 }, carter: { x: 66.6, y: 147.4 },
  }),
  wardens: Object.freeze([[[55.5, 145.4], [69, 145.4]], [[46, 155], [58, 157]], [[53.6, 133.4], [40.6, 134]]]),
});

const SHARED = Object.freeze({ owned: true });
const BEDS = Object.freeze([[44.2, 138.8], [46.6, 138.8], [50.4, 138.8], [52.8, 138.8], [44.2, 140.9], [52.8, 140.9]]);
const TENTS = Object.freeze([
  [58.6, 138.6], [62, 138.2], [65.4, 138.6], [68.8, 139.2], [60.4, 142.4], [63.8, 142.2], [67.2, 142.6],
  [42.6, 157.4], [46, 160.4], [50, 160.6], [53, 158.8], [66, 156.6], [70, 158.4],
]);
const FURNITURE = Object.freeze([
  ['crate', 48.4, 137.8, SHARED], ['candle', 48.4, 138.6], ['vase', 47.6, 138, SHARED],
  ['pot', 43.8, 147.6], ['table', 42, 146.8, SHARED], ['crate', 40.8, 145.8, SHARED],
  ['stump', 46, 152], ['stump', 50.2, 152.4], ['stump', 45.2, 150], ['lantern', 44, 149, SHARED], ['lantern', 54, 150.6, SHARED], ['sign', 55.6, 149.2, { words: ['bed', 'stew'] }],
  ['chest', 62, 147.4, { owned: true, holds: { potion: 2 } }], ['cart', 64.2, 147.2, { opened: true }], ['lantern', 62, 144.4, SHARED],
  ['lantern', 48, 158.8, SHARED], ['crate', 68, 156.4, { holds: { cloth: 2 } }], ['lantern', 67.8, 161.4], ['medkit', 64.6, 160.4],
]);

function isOnGrounds(x, y) {
  return CAMP_GROUNDS.some((ground) => Math.hypot(x - ground.x, y - ground.y) < ground.radius);
}

function planOf({ left, top, right, bottom }) {
  const rows = Array.from({ length: bottom - top }, (_, down) => (
    Array.from({ length: right - left }, (__, across) => (isOnGrounds(left + across + 0.5, top + down + 0.5) ? MARK.TILE : MARK.OUTSIDE)).join('')
  ));
  return Object.freeze({ left, top, rows });
}

export const CAMP_PLACE = Object.freeze({
  name: 'refugeeCamp', plan: planOf(AREA), room: 0, chambers: [], sentries: [],
  props: [
    ...wallsOf(REFUGE_HOUSES.long), { kind: 'door', x: REFUGE_HOUSES.long.doorX + 0.5, y: REFUGE_HOUSES.long.bottom + 0.5 },
    ...BEDS.map(([x, y]) => ({ kind: 'bed', x, y, ...SHARED })), ...TENTS.map(([x, y]) => ({ kind: 'tent', x, y, ...SHARED })),
    ...FURNITURE.map(([kind, x, y, contents]) => ({ kind, x, y, ...contents })),
  ],
});
