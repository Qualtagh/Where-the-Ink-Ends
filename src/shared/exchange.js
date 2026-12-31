import { EVENT } from './commands.js';
import { collect } from './drops.js';
import { isSettled } from './gate.js';
import { holdsAll, spend } from './goodwill.js';

export const EXCHANGE_REACH = 4;

// A rare thing is given once, a stored one only while it lies in the storehouse, one for the front only after a nest is closed, and one for the calm land only there.
export const OFFERS = Object.freeze({
  trader: [
    { asks: { stew: 2 }, item: 'shield', count: 1, stored: true },
    { asks: { warmCoat: 1 }, item: 'sword', count: 1, stored: true },
    { asks: { wood: 6 }, item: 'map', count: 1, rare: true, afterFlight: true },
  ],
  table: [
    { asks: { stone: 2 }, item: 'wall', count: 2 },
    { asks: { pelt: 2 }, item: 'warmCoat', count: 1 },
    { asks: { wood: 3 }, item: 'door', count: 1, forFront: true },
    { asks: { wood: 8, stone: 4, cloth: 1 }, item: 'turret', count: 1, forFront: true },
    { asks: { wood: 6, stone: 6 }, item: 'beacon', count: 1, forFront: true },
  ],
  campfire: [
    { asks: { mushroom: 3, herb: 1 }, item: 'stew', count: 1 },
    { asks: { wheat: 3 }, item: 'bread', count: 1 },
  ],
});

export function openOffers(world, source) {
  if (source.kind === 'trader' && world.grudge) {
    world.events.push({ type: EVENT.SPOKE, source, line: 'I don\'t deal with your kind. Go.' });
    return;
  }
  if (!hasOffers(world, source)) {
    world.events.push({ type: EVENT.SPOKE, source, line: 'I have nothing left to trade. No carts come here anymore.' });
    return;
  }
  world.events.push({ type: EVENT.OFFERS_OPENED, source });
}

function hasOffers(world, { kind }) {
  return OFFERS[kind].some((offer) => isOffered(world, offer));
}

export function isOffered(world, offer) {
  if (offer.stored) return storeOf(world, offer) !== undefined;
  if (offer.forFront) return world.nests.some(({ closed }) => closed);
  if (offer.afterFlight && !isSettled(world)) return false;
  return !offer.rare || !world.sold.includes(offer.item);
}

export function canExchange(world, offer) {
  return isOffered(world, offer) && holdsAll(world.bag, offer.asks);
}

export function isWithinExchange(world, source) {
  if (source.kind === 'trader' && world.grudge) return false;
  if (source.health <= 0 || source.burning || !hasOffers(world, source)) return false;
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
  return [...world.props.values()].find(({ owned, opened, blanked, holds }) => owned && !opened && !blanked && holds?.[item]);
}
