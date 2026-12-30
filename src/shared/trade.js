import { EVENT } from './commands.js';
import { collect } from './drops.js';
import { holdsAll, spend } from './goodwill.js';

export const TRADE_REACH = 4;

// A rare thing is sold once, and a stored one only while it lies in the storehouse.
export const OFFERS = Object.freeze([
  { asks: { wood: 5 }, item: 'milk', count: 1 },
  { asks: { herb: 4, mushroom: 3 }, item: 'potion', count: 1 },
  { asks: { wood: 3, stone: 2 }, item: 'vase', count: 3 },
  { asks: { stone: 8 }, item: 'bomb', count: 2 },
  { asks: { wood: 14, stone: 6 }, item: 'shield', count: 1, rare: true },
  { asks: { wood: 10, stone: 12, herb: 6 }, item: 'ring', count: 1, stored: true },
]);

export function greet(world, trader) {
  if (world.grudge) {
    world.events.push({ type: EVENT.SPOKE, source: trader, line: 'I don\'t deal with your kind. Go.' });
    return;
  }
  world.events.push({ type: EVENT.TRADE_OPENED, trader });
}

export function isOnSale(world, offer) {
  if (offer.stored) return storeOf(world, offer) !== undefined;
  return !offer.rare || !world.sold.includes(offer.item);
}

export function canTrade(world, offer) {
  return isOnSale(world, offer) && holdsAll(world.bag, offer.asks);
}

export function isDealing(world, trader) {
  return !world.grudge && Math.hypot(world.hero.x - trader.x, world.hero.y - trader.y) < TRADE_REACH;
}

export function trade(world, index) {
  const offer = OFFERS[index];
  const trader = world.folk.find((person) => person.kind === 'trader' && isDealing(world, person));
  if (!trader || !canTrade(world, offer)) return;
  spend(world.bag, offer.asks);
  if (offer.stored) {
    const store = storeOf(world, offer);
    const { [offer.item]: sold, ...left } = store.holds;
    store.holds = left;
  } else if (offer.rare) world.sold.push(offer.item);
  collect(world, offer.item, offer.count, trader.x, trader.y);
}

function storeOf(world, { item }) {
  return [...world.props.values()].find(({ owned, opened, holds }) => owned && !opened && holds?.[item]);
}
