import { undress } from './gear.js';
import { ITEMS, take } from './items.js';

// A price may name a kind of goods instead of one thing.
export const GOODS = Object.freeze({ meal: Object.freeze(Object.keys(ITEMS).filter((item) => ITEMS[item].cooked)) });

export function itemsFor(asked) {
  return GOODS[asked] ?? [asked];
}

export function countOwned(player, asked) {
  return itemsFor(asked).reduce((sum, item) => sum + (player.bag[item] ?? 0) + wearersOf(player, item).length, 0);
}

export function canPay(player, price) {
  return Object.entries(price).every(([asked, count]) => countOwned(player, asked) >= count);
}

export function pay(player, price) {
  for (const [asked, count] of Object.entries(price)) for (let i = 0; i < count; i += 1) giveUp(player, asked);
}

function giveUp(player, asked) {
  const items = itemsFor(asked);
  if (items.some((item) => take(player.bag, item))) return;
  const worn = items.find((item) => wearersOf(player, item).length > 0);
  undress(player, wearersOf(player, worn)[0], worn);
}

function wearersOf({ party }, item) {
  return party.filter(({ weapon, gear }) => weapon === item || Object.values(gear).includes(item));
}
