import { EVENT } from './commands.js';
import { collect } from './drops.js';
import { holdsAll, spend } from './goodwill.js';

export const EXCHANGE_REACH = 4;

// A rare thing is given once, and a stored one only while it lies in the storehouse.
export const OFFERS = Object.freeze({
  trader: [
    { asks: { wood: 5 }, item: 'milk', count: 1 },
    { asks: { wood: 4 }, item: 'cloth', count: 2 },
    { asks: { wood: 3, stone: 2 }, item: 'vase', count: 3 },
    { asks: { stone: 8 }, item: 'bomb', count: 2 },
    { asks: { wood: 14, stone: 6 }, item: 'shield', count: 1, rare: true },
    { asks: { wood: 10, stone: 12, herb: 6 }, item: 'ring', count: 1, stored: true },
  ],
  table: [
    { asks: { stone: 2 }, item: 'wall', count: 2 },
    { asks: { wood: 3 }, item: 'door', count: 1 },
    { asks: { wood: 8, stone: 4, cloth: 2 }, item: 'turret', count: 1 },
    { asks: { wood: 6, stone: 6 }, item: 'beacon', count: 1 },
    { asks: { wood: 3, stone: 4 }, item: 'pickaxe', count: 1 },
    { asks: { wood: 5, cloth: 2 }, item: 'bow', count: 1 },
    { asks: { cloth: 4 }, item: 'coat', count: 1 },
  ],
  campfire: [
    { asks: { mushroom: 3, herb: 1 }, item: 'stew', count: 1 },
    { asks: { herb: 5, mushroom: 2, milk: 1 }, item: 'potion', count: 1 },
  ],
});

export function openOffers(world, source) {
  if (source.kind === 'trader' && world.grudge) {
    world.events.push({ type: EVENT.SPOKE, source, line: 'I don\'t deal with your kind. Go.' });
    return;
  }
  world.events.push({ type: EVENT.OFFERS_OPENED, source });
}

export function isOffered(world, offer) {
  if (offer.stored) return storeOf(world, offer) !== undefined;
  return !offer.rare || !world.sold.includes(offer.item);
}

export function canExchange(world, offer) {
  return isOffered(world, offer) && holdsAll(world.bag, offer.asks);
}

export function isWithinExchange(world, source) {
  if (source.kind === 'trader' && world.grudge) return false;
  if (source.health <= 0 || source.burning) return false;
  return Math.hypot(world.hero.x - source.x, world.hero.y - source.y) < EXCHANGE_REACH;
}

export function exchange(world, source, index) {
  const offer = OFFERS[source?.kind]?.[index];
  if (!offer || !isWithinExchange(world, source) || !canExchange(world, offer)) return;
  spend(world.bag, offer.asks);
  if (offer.stored) {
    const store = storeOf(world, offer);
    const { [offer.item]: given, ...left } = store.holds;
    store.holds = left;
  } else if (offer.rare) world.sold.push(offer.item);
  collect(world, offer.item, offer.count, source.x, source.y);
}

function storeOf(world, { item }) {
  return [...world.props.values()].find(({ owned, opened, holds }) => owned && !opened && holds?.[item]);
}
