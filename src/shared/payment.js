import { undress } from './gear.js';
import { ITEMS, take } from './items.js';

// A price may name a kind of goods instead of one thing.
export const GOODS = Object.freeze({ meal: Object.freeze(Object.keys(ITEMS).filter((item) => ITEMS[item].cooked)) });

export function itemsFor(asked) {
  return GOODS[asked] ?? [asked];
}

export function countOwned(world, asked) {
  return itemsFor(asked).reduce((sum, item) => sum + (world.bag[item] ?? 0) + wearersOf(world, item).length, 0);
}

export function canPay(world, price) {
  return Object.entries(price).every(([asked, count]) => countOwned(world, asked) >= count);
}

export function pay(world, price) {
  for (const [asked, count] of Object.entries(price)) for (let i = 0; i < count; i += 1) giveUp(world, asked);
}

function giveUp(world, asked) {
  const items = itemsFor(asked);
  if (items.some((item) => take(world.bag, item))) return;
  const worn = items.find((item) => wearersOf(world, item).length > 0);
  undress(world, wearersOf(world, worn)[0], worn);
}

function wearersOf({ party }, item) {
  return party.filter(({ weapon, gear }) => weapon === item || Object.values(gear).includes(item));
}
